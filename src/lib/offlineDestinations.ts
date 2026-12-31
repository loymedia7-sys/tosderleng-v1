import { getOptimizedImageUrl } from './cloudinary';
import { findProvinceForPoint } from '../data/cambodiaProvinces';
import {
  deleteOfflineDestinationRecord,
  getAllOfflineDestinations,
  getOfflineDestination,
  OFFLINE_PHOTO_CACHE,
  putOfflineDestination,
  type OfflineDestinationRecord,
} from './offlineDb';
import type { Activity, Category, Destination, District, SubLocation } from '../types';

export interface OfflinePhotoItem {
  url: string;
  destinationId: string;
  destinationSlug: string;
  destinationNameKm: string;
  destinationNameEn: string;
}

/**
 * Collects the exact optimized image URLs rendered by DestinationCard,
 * DestinationDetailPage hero, and gallery so they hit Cache Storage offline.
 */
function collectDestinationPhotoUrls(destination: Destination): string[] {
  const urls = new Set<string>();
  if (destination.coverImage) {
    urls.add(getOptimizedImageUrl(destination.coverImage, { width: 1600 }));
    urls.add(getOptimizedImageUrl(destination.coverImage, { width: 640 }));
    urls.add(getOptimizedImageUrl(destination.coverImage, { width: 280 }));
  }
  for (const item of (destination.gallery || []).slice(0, 8)) {
    if (item.url) {
      urls.add(getOptimizedImageUrl(item.url, { width: 900 }));
      urls.add(getOptimizedImageUrl(item.url, { width: 480 }));
    }
  }
  return Array.from(urls);
}

export async function downloadDestinationOffline(params: {
  destination: Destination;
  activities: Activity[];
  subLocations: SubLocation[];
  category?: Category;
  district?: District;
}): Promise<OfflineDestinationRecord> {
  const { destination, activities, subLocations, category, district } = params;
  const photoUrls = collectDestinationPhotoUrls(destination);

  let cachedPhotoCount = 0;
  let cachedBytes = new Blob([
    JSON.stringify({ destination, activities, subLocations, category, district }),
  ]).size;

  if (typeof caches !== 'undefined') {
    const cache = await caches.open(OFFLINE_PHOTO_CACHE);
    await Promise.all(
      photoUrls.map(async (url) => {
        try {
          const existing = await cache.match(url);
          if (existing) {
            const blob = await existing.clone().blob();
            cachedBytes += blob.size || 45 * 1024;
            cachedPhotoCount++;
            return;
          }
          const res = await fetch(url, { mode: 'cors' });
          if (res.ok) {
            const blob = await res.clone().blob();
            await cache.put(url, res);
            cachedBytes += blob.size || 45 * 1024;
            cachedPhotoCount++;
          }
        } catch {
          // Fallback: attempt no-cors opaque cache if CORS blocked
          try {
            const opaque = await fetch(url, { mode: 'no-cors' });
            await cache.put(url, opaque);
            cachedBytes += 60 * 1024;
            cachedPhotoCount++;
          } catch {
            // Skip unreachable photo
          }
        }
      })
    );
  }

  const province = findProvinceForPoint(
    destination.location.latitude,
    destination.location.longitude
  );

  const record: OfflineDestinationRecord = {
    id: destination.id,
    slug: destination.slug,
    provinceId: province.id,
    destination,
    activities,
    subLocations,
    category,
    district,
    photoUrls,
    cachedPhotoCount,
    cachedBytes,
    downloadedAt: Date.now(),
  };

  await putOfflineDestination(record);
  return record;
}

export async function removeDestinationOffline(destinationId: string): Promise<void> {
  const all = await getAllOfflineDestinations();
  const target = all.find((d) => d.id === destinationId);
  if (target && typeof caches !== 'undefined') {
    const retained = new Set<string>();
    for (const other of all) {
      if (other.id === destinationId) continue;
      other.photoUrls.forEach((u) => retained.add(u));
    }
    const cache = await caches.open(OFFLINE_PHOTO_CACHE);
    for (const url of target.photoUrls) {
      if (!retained.has(url)) {
        await cache.delete(url);
      }
    }
  }
  await deleteOfflineDestinationRecord(destinationId);
}

export async function isDestinationDownloadedOffline(
  destinationId: string
): Promise<boolean> {
  const rec = await getOfflineDestination(destinationId);
  return Boolean(rec);
}

/**
 * Pure local offline search across all downloaded destinations in IndexedDB.
 */
export function searchOfflineDestinations(
  records: OfflineDestinationRecord[],
  query: string
): OfflineDestinationRecord[] {
  const q = query.trim().toLowerCase();
  if (!q) return records;
  return records.filter((rec) => {
    const d = rec.destination;
    const haystack = [
      d.name.km,
      d.name.en,
      ...(d.altNames || []),
      d.description.km,
      d.description.en,
      d.location.address,
      ...(d.highlights || []).map((h) => `${h.km} ${h.en}`),
      rec.district?.name.km || '',
      rec.district?.name.en || '',
      rec.category?.name.km || '',
      rec.category?.name.en || '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Returns one displayable primary/gallery photo list from downloaded destinations
 * for the Offline Photos section of Offline Center.
 */
export function extractOfflinePhotos(
  records: OfflineDestinationRecord[]
): OfflinePhotoItem[] {
  const items: OfflinePhotoItem[] = [];
  const seen = new Set<string>();
  for (const rec of records) {
    const displayUrls = [
      getOptimizedImageUrl(rec.destination.coverImage, { width: 640 }),
      ...(rec.destination.gallery || [])
        .slice(0, 6)
        .map((g) => getOptimizedImageUrl(g.url, { width: 900 })),
    ];
    for (const url of displayUrls) {
      if (!url || seen.has(url)) continue;
      seen.add(url);
      items.push({
        url,
        destinationId: rec.id,
        destinationSlug: rec.slug,
        destinationNameKm: rec.destination.name.km,
        destinationNameEn: rec.destination.name.en,
      });
    }
  }
  return items;
}
