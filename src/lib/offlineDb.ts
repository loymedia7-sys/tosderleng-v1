import type {
  Activity,
  Category,
  Destination,
  District,
  GeoCoordinates,
  SubLocation,
} from '../types';

export const OFFLINE_DB_NAME = 'tosderleng-offline-v1';
export const OFFLINE_DB_VERSION = 1;

export const OFFLINE_TILE_CACHE = 'tdl-offline-tiles-v1';
export const OFFLINE_PHOTO_CACHE = 'tdl-offline-photos-v1';

export type ProvinceDownloadStatus =
  | 'idle'
  | 'downloading'
  | 'paused'
  | 'downloaded'
  | 'failed';

export interface OfflineProvinceRecord {
  provinceId: string;
  status: ProvinceDownloadStatus;
  downloadedTiles: number;
  totalTiles: number;
  failedTiles: number;
  downloadedBytes: number;
  tileUrls: string[];
  roadNetworkDownloaded: boolean;
  roadBytes: number;
  roadNodeCount?: number;
  roadEdgeCount?: number;
  error?: string;
  updatedAt: number;
}

export interface OfflineDestinationRecord {
  id: string;
  slug: string;
  provinceId: string;
  destination: Destination;
  activities: Activity[];
  subLocations: SubLocation[];
  category?: Category;
  district?: District;
  photoUrls: string[];
  cachedPhotoCount: number;
  cachedBytes: number;
  downloadedAt: number;
}

export interface RoadGraphEdge {
  to: string;
  /** Distance in kilometers */
  distKm: number;
  /** Optional road name for turn hints */
  name?: string;
}

export interface OfflineRoadGraphRecord {
  provinceId: string;
  bbox: [number, number, number, number];
  /** nodeId -> [lat, lng] */
  nodes: Record<string, [number, number]>;
  /** nodeId -> outgoing edges */
  edges: Record<string, RoadGraphEdge[]>;
  nodeCount: number;
  edgeCount: number;
  bytes: number;
  downloadedAt: number;
}

export interface OfflineRouteRecord {
  id: string;
  destinationId: string;
  destinationNameKm: string;
  destinationNameEn: string;
  origin: GeoCoordinates;
  destination: GeoCoordinates;
  /** Ordered [lat, lng] polyline points */
  coordinates: [number, number][];
  distanceKm: number;
  durationMinutes: number;
  roadNames: string[];
  provinceIds: string[];
  createdAt: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

export function isIndexedDbAvailable(): boolean {
  return typeof indexedDB !== 'undefined';
}

export function openOfflineDb(): Promise<IDBDatabase> {
  if (!isIndexedDbAvailable()) {
    return Promise.reject(new Error('IndexedDB is not supported in this browser.'));
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(OFFLINE_DB_NAME, OFFLINE_DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('provinces')) {
        db.createObjectStore('provinces', { keyPath: 'provinceId' });
      }
      if (!db.objectStoreNames.contains('destinations')) {
        const destStore = db.createObjectStore('destinations', { keyPath: 'id' });
        destStore.createIndex('slug', 'slug', { unique: false });
        destStore.createIndex('provinceId', 'provinceId', { unique: false });
      }
      if (!db.objectStoreNames.contains('roadGraphs')) {
        db.createObjectStore('roadGraphs', { keyPath: 'provinceId' });
      }
      if (!db.objectStoreNames.contains('routes')) {
        const routeStore = db.createObjectStore('routes', { keyPath: 'id' });
        routeStore.createIndex('destinationId', 'destinationId', { unique: false });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('Failed to open IndexedDB'));
    };
  });

  return dbPromise;
}

async function runTx<T>(
  storeName: 'provinces' | 'destinations' | 'roadGraphs' | 'routes',
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  const db = await openOfflineDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = fn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error(`IndexedDB error in ${storeName}`));
  });
}

// Provinces
export async function getAllOfflineProvinces(): Promise<OfflineProvinceRecord[]> {
  if (!isIndexedDbAvailable()) return [];
  return runTx('provinces', 'readonly', (s) => s.getAll());
}

export async function getOfflineProvince(
  provinceId: string
): Promise<OfflineProvinceRecord | undefined> {
  if (!isIndexedDbAvailable()) return undefined;
  return runTx('provinces', 'readonly', (s) => s.get(provinceId));
}

export async function putOfflineProvince(record: OfflineProvinceRecord): Promise<void> {
  await runTx('provinces', 'readwrite', (s) => s.put(record));
}

export async function deleteOfflineProvinceRecord(provinceId: string): Promise<void> {
  await runTx('provinces', 'readwrite', (s) => s.delete(provinceId));
}

// Destinations
export async function getAllOfflineDestinations(): Promise<OfflineDestinationRecord[]> {
  if (!isIndexedDbAvailable()) return [];
  return runTx('destinations', 'readonly', (s) => s.getAll());
}

export async function getOfflineDestination(
  id: string
): Promise<OfflineDestinationRecord | undefined> {
  if (!isIndexedDbAvailable()) return undefined;
  return runTx('destinations', 'readonly', (s) => s.get(id));
}

export async function getOfflineDestinationBySlug(
  slug: string
): Promise<OfflineDestinationRecord | undefined> {
  if (!isIndexedDbAvailable()) return undefined;
  const all = await getAllOfflineDestinations();
  return all.find((d) => d.slug === slug);
}

export async function putOfflineDestination(record: OfflineDestinationRecord): Promise<void> {
  await runTx('destinations', 'readwrite', (s) => s.put(record));
}

export async function deleteOfflineDestinationRecord(id: string): Promise<void> {
  await runTx('destinations', 'readwrite', (s) => s.delete(id));
}

// Road Graphs
export async function getAllRoadGraphs(): Promise<OfflineRoadGraphRecord[]> {
  if (!isIndexedDbAvailable()) return [];
  return runTx('roadGraphs', 'readonly', (s) => s.getAll());
}

export async function getRoadGraph(
  provinceId: string
): Promise<OfflineRoadGraphRecord | undefined> {
  if (!isIndexedDbAvailable()) return undefined;
  return runTx('roadGraphs', 'readonly', (s) => s.get(provinceId));
}

export async function putRoadGraph(record: OfflineRoadGraphRecord): Promise<void> {
  await runTx('roadGraphs', 'readwrite', (s) => s.put(record));
}

export async function deleteRoadGraph(provinceId: string): Promise<void> {
  await runTx('roadGraphs', 'readwrite', (s) => s.delete(provinceId));
}

// Saved Routes
export async function getAllOfflineRoutes(): Promise<OfflineRouteRecord[]> {
  if (!isIndexedDbAvailable()) return [];
  const routes = await runTx<OfflineRouteRecord[]>('routes', 'readonly', (s) => s.getAll());
  return routes.sort((a, b) => b.createdAt - a.createdAt);
}

export async function putOfflineRoute(record: OfflineRouteRecord): Promise<void> {
  await runTx('routes', 'readwrite', (s) => s.put(record));
}

export async function deleteOfflineRoute(id: string): Promise<void> {
  await runTx('routes', 'readwrite', (s) => s.delete(id));
}
