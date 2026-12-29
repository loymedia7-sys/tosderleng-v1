import type { GeoCoordinates } from '../types';

export const BATTAMBANG_CENTER: GeoCoordinates = {
  latitude: 13.0957,
  longitude: 103.2022,
};

export function haversineDistanceKm(a: GeoCoordinates, b: GeoCoordinates): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function formatDistance(km: number, lang: 'km' | 'en'): string {
  if (km < 1) {
    const m = Math.round(km * 1000);
    return lang === 'km' ? `${m} ម៉ែត្រ` : `${m} m`;
  }
  const rounded = km < 10 ? km.toFixed(1) : Math.round(km).toString();
  return lang === 'km' ? `${rounded} គ.ម.` : `${rounded} km`;
}

export function estimateRouteSummary(points: GeoCoordinates[]): {
  distanceKm: number;
  driveMinutes: number;
} {
  if (points.length < 2) return { distanceKm: 0, driveMinutes: 0 };
  let totalStraight = 0;
  for (let i = 0; i < points.length - 1; i++) {
    totalStraight += haversineDistanceKm(points[i], points[i + 1]);
  }
  // Road winding multiplier ~1.28x, avg Battambang provincial speed ~38 km/h
  const roadKm = Math.round(totalStraight * 1.28 * 10) / 10;
  const driveMinutes = Math.round((roadKm / 38) * 60);
  return { distanceKm: roadKm, driveMinutes };
}

export function getGoogleMapsDirectionsUrl(dest: GeoCoordinates, origin?: GeoCoordinates | null): string {
  const base = 'https://www.google.com/maps/dir/?api=1';
  const destParam = `&destination=${dest.latitude},${dest.longitude}`;
  const originParam = origin ? `&origin=${origin.latitude},${origin.longitude}` : '';
  return `${base}${originParam}${destParam}&travelmode=driving`;
}
