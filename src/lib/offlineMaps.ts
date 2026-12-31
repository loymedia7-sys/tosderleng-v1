import L from 'leaflet';
import type { CambodiaProvince } from '../data/cambodiaProvinces';
import { getProvinceById } from '../data/cambodiaProvinces';
import {
  deleteOfflineProvinceRecord,
  deleteRoadGraph,
  getAllOfflineProvinces,
  getOfflineProvince,
  OFFLINE_TILE_CACHE,
  putOfflineProvince,
  type OfflineProvinceRecord,
} from './offlineDb';

/**
 * CORS-enabled raster tile URL template (CARTO Voyager).
 * Exact same URL is used by the downloader, Service Worker, and Leaflet map
 * so cached tiles match 1:1 with zero duplication.
 */
export const OFFLINE_TILE_URL_TEMPLATE =
  'https://a.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png';

export const OFFLINE_TILE_ATTRIBUTION =
  '&copy; OpenStreetMap contributors &copy; CARTO';

/** Average raster tile size estimate (~18 KB) for pre-download size display */
const AVG_TILE_BYTES = 18 * 1024;
/** Safety buffer when checking browser storage quota (12 MB) */
const QUOTA_SAFETY_BUFFER_BYTES = 12 * 1024 * 1024;

function lonToTileX(lon: number, zoom: number): number {
  return Math.floor(((lon + 180) / 360) * Math.pow(2, zoom));
}

function latToTileY(lat: number, zoom: number): number {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) *
      Math.pow(2, zoom)
  );
}

function enumerateBboxTiles(
  bbox: [number, number, number, number],
  minZoom: number,
  maxZoom: number,
  out: Set<string>
): void {
  const [south, west, north, east] = bbox;
  for (let z = minZoom; z <= maxZoom; z++) {
    const xMin = lonToTileX(west, z);
    const xMax = lonToTileX(east, z);
    const yMin = latToTileY(north, z);
    const yMax = latToTileY(south, z);
    for (let x = xMin; x <= xMax; x++) {
      for (let y = yMin; y <= yMax; y++) {
        out.add(
          OFFLINE_TILE_URL_TEMPLATE.replace('{z}', String(z))
            .replace('{x}', String(x))
            .replace('{y}', String(y))
        );
      }
    }
  }
}

/**
 * Generates the deduplicated list of tile URLs for a province:
 * - Full province bbox at zooms 8–11 (regional & provincial overview)
 * - Tourist/provincial capital core at zooms 12–14 (street-level navigation)
 */
export function getProvinceTileUrls(province: CambodiaProvince): string[] {
  const urls = new Set<string>();
  enumerateBboxTiles(province.bbox, 8, 11, urls);

  const [cLat, cLng] = province.center;
  const r = province.coreRadiusDeg;
  const coreBbox: [number, number, number, number] = [
    Math.max(province.bbox[0], cLat - r),
    Math.max(province.bbox[1], cLng - r),
    Math.min(province.bbox[2], cLat + r),
    Math.min(province.bbox[3], cLng + r),
  ];
  enumerateBboxTiles(coreBbox, 12, 13, urls);

  // Tighter town center at z14 for crisp street detail
  const townR = r * 0.45;
  const townBbox: [number, number, number, number] = [
    cLat - townR,
    cLng - townR,
    cLat + townR,
    cLng + townR,
  ];
  enumerateBboxTiles(townBbox, 14, 14, urls);

  return Array.from(urls);
}

export function estimateProvinceDownload(province: CambodiaProvince): {
  tileCount: number;
  estimatedBytes: number;
  estimatedMB: number;
} {
  const tileCount = getProvinceTileUrls(province).length;
  const estimatedBytes = tileCount * AVG_TILE_BYTES;
  const estimatedMB = Math.max(1, Math.round((estimatedBytes / (1024 * 1024)) * 10) / 10);
  return { tileCount, estimatedBytes, estimatedMB };
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export interface StorageQuotaInfo {
  usageBytes: number;
  quotaBytes: number;
  availableBytes: number;
  persisted: boolean;
  supported: boolean;
}

export async function getStorageQuotaInfo(): Promise<StorageQuotaInfo> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) {
    return {
      usageBytes: 0,
      quotaBytes: 0,
      availableBytes: 0,
      persisted: false,
      supported: false,
    };
  }
  try {
    const [est, persisted] = await Promise.all([
      navigator.storage.estimate(),
      navigator.storage.persisted ? navigator.storage.persisted() : Promise.resolve(false),
    ]);
    const usage = est.usage ?? 0;
    const quota = est.quota ?? 0;
    return {
      usageBytes: usage,
      quotaBytes: quota,
      availableBytes: Math.max(0, quota - usage),
      persisted,
      supported: true,
    };
  } catch {
    return {
      usageBytes: 0,
      quotaBytes: 0,
      availableBytes: 0,
      persisted: false,
      supported: false,
    };
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return false;
  }
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

// Active download controller state (in-memory)
interface ActiveDownloadTask {
  provinceId: string;
  abortController: AbortController;
  paused: boolean;
  cancelled: boolean;
}

const activeDownloads = new Map<string, ActiveDownloadTask>();
type DownloadListener = (record: OfflineProvinceRecord) => void;
const listeners = new Set<DownloadListener>();

export function subscribeProvinceDownloads(fn: DownloadListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function emitUpdate(record: OfflineProvinceRecord): void {
  listeners.forEach((fn) => {
    try {
      fn(record);
    } catch {
      // ignore listener errors
    }
  });
}

export function isProvinceDownloading(provinceId: string): boolean {
  return activeDownloads.has(provinceId);
}

export async function pauseProvinceDownload(provinceId: string): Promise<void> {
  const task = activeDownloads.get(provinceId);
  if (task) {
    task.paused = true;
    task.abortController.abort();
  } else {
    const existing = await getOfflineProvince(provinceId);
    if (existing && existing.status === 'downloading') {
      const updated: OfflineProvinceRecord = {
        ...existing,
        status: 'paused',
        updatedAt: Date.now(),
      };
      await putOfflineProvince(updated);
      emitUpdate(updated);
    }
  }
}

export async function cancelProvinceDownload(provinceId: string): Promise<void> {
  const task = activeDownloads.get(provinceId);
  if (task) {
    task.cancelled = true;
    task.abortController.abort();
  }
  await deleteProvinceMap(provinceId);
}

/**
 * Downloads (or resumes / retries) map tiles for a Cambodian province.
 * Deduplicates against already-cached tiles in Cache Storage so overlapping
 * tiles are never downloaded twice.
 */
export async function downloadProvinceMap(
  provinceId: string
): Promise<OfflineProvinceRecord> {
  const province = getProvinceById(provinceId);
  if (!province) {
    throw new Error(`Unknown province: ${provinceId}`);
  }
  if (typeof caches === 'undefined') {
    throw new Error('Cache Storage is not supported in this browser.');
  }
  if (activeDownloads.has(provinceId)) {
    const existing = await getOfflineProvince(provinceId);
    if (existing) return existing;
  }

  const tileUrls = getProvinceTileUrls(province);
  const existingRecord = await getOfflineProvince(provinceId);

  // Check storage quota before starting
  const quota = await getStorageQuotaInfo();
  const est = estimateProvinceDownload(province);
  if (
    quota.supported &&
    quota.quotaBytes > 0 &&
    quota.availableBytes < est.estimatedBytes + QUOTA_SAFETY_BUFFER_BYTES
  ) {
    const failedRec: OfflineProvinceRecord = {
      provinceId,
      status: 'failed',
      downloadedTiles: existingRecord?.downloadedTiles ?? 0,
      totalTiles: tileUrls.length,
      failedTiles: 0,
      downloadedBytes: existingRecord?.downloadedBytes ?? 0,
      tileUrls: existingRecord?.tileUrls ?? [],
      roadNetworkDownloaded: existingRecord?.roadNetworkDownloaded ?? false,
      roadBytes: existingRecord?.roadBytes ?? 0,
      error: 'INSUFFICIENT_STORAGE',
      updatedAt: Date.now(),
    };
    await putOfflineProvince(failedRec);
    emitUpdate(failedRec);
    return failedRec;
  }

  const abortController = new AbortController();
  const task: ActiveDownloadTask = {
    provinceId,
    abortController,
    paused: false,
    cancelled: false,
  };
  activeDownloads.set(provinceId, task);

  const cache = await caches.open(OFFLINE_TILE_CACHE);
  let downloadedTiles = 0;
  let failedTiles = 0;
  let downloadedBytes = 0;
  const cachedUrls: string[] = [];

  const initialRecord: OfflineProvinceRecord = {
    provinceId,
    status: 'downloading',
    downloadedTiles: 0,
    totalTiles: tileUrls.length,
    failedTiles: 0,
    downloadedBytes: existingRecord?.downloadedBytes ?? 0,
    tileUrls: existingRecord?.tileUrls ?? [],
    roadNetworkDownloaded: existingRecord?.roadNetworkDownloaded ?? false,
    roadBytes: existingRecord?.roadBytes ?? 0,
    error: undefined,
    updatedAt: Date.now(),
  };
  await putOfflineProvince(initialRecord);
  emitUpdate(initialRecord);

  // Concurrency worker pool (6 parallel requests — respectful to tile servers & fast on mobile)
  const CONCURRENCY = 6;
  let cursor = 0;
  let lastPersistAt = Date.now();

  const persistProgress = async (force = false) => {
    const now = Date.now();
    if (!force && now - lastPersistAt < 450) return;
    lastPersistAt = now;
    const rec: OfflineProvinceRecord = {
      provinceId,
      status: 'downloading',
      downloadedTiles,
      totalTiles: tileUrls.length,
      failedTiles,
      downloadedBytes,
      tileUrls: [...cachedUrls],
      roadNetworkDownloaded: existingRecord?.roadNetworkDownloaded ?? false,
      roadBytes: existingRecord?.roadBytes ?? 0,
      updatedAt: now,
    };
    await putOfflineProvince(rec);
    emitUpdate(rec);
  };

  const worker = async () => {
    while (cursor < tileUrls.length) {
      if (task.paused || task.cancelled) return;
      const url = tileUrls[cursor++];
      try {
        // Deduplication: skip network fetch if tile is already cached
        const existingMatch = await cache.match(url);
        if (existingMatch) {
          const blob = await existingMatch.clone().blob();
          downloadedBytes += blob.size || AVG_TILE_BYTES;
          downloadedTiles++;
          cachedUrls.push(url);
          await persistProgress();
          continue;
        }

        const response = await fetch(url, {
          mode: 'cors',
          signal: abortController.signal,
        });
        if (!response.ok) {
          failedTiles++;
          await persistProgress();
          continue;
        }
        const blob = await response.clone().blob();
        await cache.put(url, response);
        downloadedBytes += blob.size || AVG_TILE_BYTES;
        downloadedTiles++;
        cachedUrls.push(url);
        await persistProgress();
      } catch (err: unknown) {
        if (task.paused || task.cancelled) return;
        const name = (err as { name?: string })?.name;
        if (name === 'QuotaExceededError') {
          task.paused = false;
          task.cancelled = false;
          abortController.abort();
          const quotaRec: OfflineProvinceRecord = {
            provinceId,
            status: 'failed',
            downloadedTiles,
            totalTiles: tileUrls.length,
            failedTiles: tileUrls.length - downloadedTiles,
            downloadedBytes,
            tileUrls: cachedUrls,
            roadNetworkDownloaded: existingRecord?.roadNetworkDownloaded ?? false,
            roadBytes: existingRecord?.roadBytes ?? 0,
            error: 'INSUFFICIENT_STORAGE',
            updatedAt: Date.now(),
          };
          await putOfflineProvince(quotaRec);
          emitUpdate(quotaRec);
          return;
        }
        failedTiles++;
        await persistProgress();
      }
    }
  };

  try {
    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  } finally {
    activeDownloads.delete(provinceId);
  }

  if (task.cancelled) {
    return {
      provinceId,
      status: 'idle',
      downloadedTiles: 0,
      totalTiles: tileUrls.length,
      failedTiles: 0,
      downloadedBytes: 0,
      tileUrls: [],
      roadNetworkDownloaded: false,
      roadBytes: 0,
      updatedAt: Date.now(),
    };
  }

  const latestAfter = await getOfflineProvince(provinceId);
  if (latestAfter?.error === 'INSUFFICIENT_STORAGE') {
    return latestAfter;
  }

  if (task.paused) {
    const pausedRec: OfflineProvinceRecord = {
      provinceId,
      status: 'paused',
      downloadedTiles,
      totalTiles: tileUrls.length,
      failedTiles,
      downloadedBytes,
      tileUrls: cachedUrls,
      roadNetworkDownloaded: existingRecord?.roadNetworkDownloaded ?? false,
      roadBytes: existingRecord?.roadBytes ?? 0,
      updatedAt: Date.now(),
    };
    await putOfflineProvince(pausedRec);
    emitUpdate(pausedRec);
    return pausedRec;
  }

  // Consider download successful if at least 95% of tiles succeeded
  const successRatio = tileUrls.length > 0 ? downloadedTiles / tileUrls.length : 0;
  const finalStatus = successRatio >= 0.95 ? 'downloaded' : 'failed';
  const finalRecord: OfflineProvinceRecord = {
    provinceId,
    status: finalStatus,
    downloadedTiles,
    totalTiles: tileUrls.length,
    failedTiles,
    downloadedBytes,
    tileUrls: cachedUrls,
    roadNetworkDownloaded: existingRecord?.roadNetworkDownloaded ?? false,
    roadBytes: existingRecord?.roadBytes ?? 0,
    error:
      finalStatus === 'failed'
        ? failedTiles > 0
          ? 'NETWORK_ERROR'
          : 'INCOMPLETE_DOWNLOAD'
        : undefined,
    updatedAt: Date.now(),
  };

  await putOfflineProvince(finalRecord);
  emitUpdate(finalRecord);
  return finalRecord;
}

/**
 * Deletes a province's map tiles (reference-counted so shared border tiles
 * used by other downloaded provinces are preserved) and its road graph.
 */
export async function deleteProvinceMap(provinceId: string): Promise<void> {
  const all = await getAllOfflineProvinces();
  const target = all.find((p) => p.provinceId === provinceId);

  if (target && typeof caches !== 'undefined') {
    const retainedUrls = new Set<string>();
    for (const other of all) {
      if (other.provinceId === provinceId) continue;
      for (const u of other.tileUrls || []) {
        retainedUrls.add(u);
      }
    }
    const cache = await caches.open(OFFLINE_TILE_CACHE);
    for (const url of target.tileUrls || []) {
      if (!retainedUrls.has(url)) {
        await cache.delete(url);
      }
    }
  }

  await deleteOfflineProvinceRecord(provinceId);
  await deleteRoadGraph(provinceId);

  emitUpdate({
    provinceId,
    status: 'idle',
    downloadedTiles: 0,
    totalTiles: 0,
    failedTiles: 0,
    downloadedBytes: 0,
    tileUrls: [],
    roadNetworkDownloaded: false,
    roadBytes: 0,
    updatedAt: Date.now(),
  });
}

/**
 * Creates a transparent/subtle "Tile not downloaded" placeholder data URI
 * shown when the user pans to an uncached area while offline.
 */
function createOfflinePlaceholderTile(): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">
    <rect width="256" height="256" fill="#F2EFE6"/>
    <path d="M0 0h256v256H0z" fill="none" stroke="#E2DCCB" stroke-width="1"/>
    <text x="128" y="122" text-anchor="middle" font-family="sans-serif" font-size="11" fill="#8B9B90">Offline area</text>
    <text x="128" y="140" text-anchor="middle" font-family="sans-serif" font-size="10" fill="#A0AEA4">Not downloaded</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const OFFLINE_PLACEHOLDER_SRC = createOfflinePlaceholderTile();

/**
 * Offline-aware Leaflet TileLayer:
 * 1. First checks `tdl-offline-tiles-v1` Cache Storage directly (instant offline & online).
 * 2. If not cached and online, loads from network.
 * 3. If not cached and offline, displays an honest "Offline area — Not downloaded" tile.
 */
export function createOfflineAwareTileLayer(): L.TileLayer {
  const OfflineTileLayer = L.TileLayer.extend({
    createTile(coords: L.Coords, done: L.DoneCallback): HTMLImageElement {
      const tile = document.createElement('img');
      tile.alt = '';
      tile.setAttribute('role', 'presentation');
      const url = (this as unknown as L.TileLayer).getTileUrl(coords);

      const loadOnlineOrFallback = () => {
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          tile.src = OFFLINE_PLACEHOLDER_SRC;
          done(undefined, tile);
          return;
        }
        tile.crossOrigin = 'anonymous';
        tile.onload = () => done(undefined, tile);
        tile.onerror = () => {
          tile.src = OFFLINE_PLACEHOLDER_SRC;
          done(undefined, tile);
        };
        tile.src = url;
      };

      if (typeof caches !== 'undefined') {
        caches
          .open(OFFLINE_TILE_CACHE)
          .then((cache) => cache.match(url))
          .then((match) => {
            if (!match) {
              loadOnlineOrFallback();
              return;
            }
            return match.blob().then((blob) => {
              const objUrl = URL.createObjectURL(blob);
              tile.onload = () => {
                URL.revokeObjectURL(objUrl);
                done(undefined, tile);
              };
              tile.onerror = () => {
                URL.revokeObjectURL(objUrl);
                loadOnlineOrFallback();
              };
              tile.src = objUrl;
            });
          })
          .catch(() => loadOnlineOrFallback());
      } else {
        loadOnlineOrFallback();
      }

      return tile;
    },
  });

  return new (OfflineTileLayer as unknown as new (
    url: string,
    opts?: L.TileLayerOptions
  ) => L.TileLayer)(OFFLINE_TILE_URL_TEMPLATE, {
    attribution: OFFLINE_TILE_ATTRIBUTION,
    maxZoom: 18,
    maxNativeZoom: 14,
  });
}
