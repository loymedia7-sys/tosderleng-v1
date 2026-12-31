import type { LocalizedText } from '../types';

export interface CambodiaProvince {
  id: string;
  name: LocalizedText;
  region: 'northwest' | 'central' | 'coastal' | 'northeast' | 'southeast';
  /** [southLat, westLng, northLat, eastLng] */
  bbox: [number, number, number, number];
  /** [lat, lng] provincial capital / tourist core */
  center: [number, number];
  /** Radius in degrees around center for high-detail street tiles (z13-z14) */
  coreRadiusDeg: number;
  featured?: boolean;
}

/**
 * All 25 Cambodian provinces & Phnom Penh municipality.
 * Battambang is listed first as TosDerLeng's flagship province.
 */
export const CAMBODIA_PROVINCES: CambodiaProvince[] = [
  {
    id: 'battambang',
    name: { km: 'បាត់ដំបង', en: 'Battambang' },
    region: 'northwest',
    bbox: [12.45, 102.35, 13.55, 103.65],
    center: [13.0957, 103.2022],
    coreRadiusDeg: 0.16,
    featured: true,
  },
  {
    id: 'siem-reap',
    name: { km: 'សៀមរាប', en: 'Siem Reap' },
    region: 'northwest',
    bbox: [13.05, 103.35, 14.08, 104.58],
    center: [13.3633, 103.8564],
    coreRadiusDeg: 0.16,
    featured: true,
  },
  {
    id: 'phnom-penh',
    name: { km: 'ភ្នំពេញ', en: 'Phnom Penh' },
    region: 'central',
    bbox: [11.42, 104.76, 11.72, 105.05],
    center: [11.5564, 104.9282],
    coreRadiusDeg: 0.14,
    featured: true,
  },
  {
    id: 'kampot',
    name: { km: 'កំពត', en: 'Kampot' },
    region: 'coastal',
    bbox: [10.42, 103.85, 11.20, 104.72],
    center: [10.6104, 104.1815],
    coreRadiusDeg: 0.13,
    featured: true,
  },
  {
    id: 'preah-sihanouk',
    name: { km: 'ព្រះសីហនុ', en: 'Preah Sihanouk' },
    region: 'coastal',
    bbox: [10.48, 103.38, 11.18, 104.05],
    center: [10.6275, 103.5221],
    coreRadiusDeg: 0.13,
    featured: true,
  },
  {
    id: 'kep',
    name: { km: 'កែប', en: 'Kep' },
    region: 'coastal',
    bbox: [10.42, 104.24, 10.60, 104.42],
    center: [10.4829, 104.3167],
    coreRadiusDeg: 0.09,
  },
  {
    id: 'banteay-meanchey',
    name: { km: 'បន្ទាយមានជ័យ', en: 'Banteay Meanchey' },
    region: 'northwest',
    bbox: [13.30, 102.35, 14.12, 103.42],
    center: [13.5859, 102.9737],
    coreRadiusDeg: 0.12,
  },
  {
    id: 'pailin',
    name: { km: 'ប៉ៃលិន', en: 'Pailin' },
    region: 'northwest',
    bbox: [12.70, 102.45, 13.06, 102.82],
    center: [12.8489, 102.6093],
    coreRadiusDeg: 0.10,
  },
  {
    id: 'pursat',
    name: { km: 'ពោធិ៍សាត់', en: 'Pursat' },
    region: 'northwest',
    bbox: [11.90, 102.70, 12.90, 104.25],
    center: [12.5388, 103.9192],
    coreRadiusDeg: 0.12,
  },
  {
    id: 'koh-kong',
    name: { km: 'កោះកុង', en: 'Koh Kong' },
    region: 'coastal',
    bbox: [10.80, 102.78, 12.15, 104.00],
    center: [11.6153, 102.9838],
    coreRadiusDeg: 0.11,
  },
  {
    id: 'kampong-cham',
    name: { km: 'កំពង់ចាម', en: 'Kampong Cham' },
    region: 'central',
    bbox: [11.82, 104.88, 12.52, 105.68],
    center: [11.9934, 105.4635],
    coreRadiusDeg: 0.12,
  },
  {
    id: 'kampong-chhnang',
    name: { km: 'កំពង់ឆ្នាំង', en: 'Kampong Chhnang' },
    region: 'central',
    bbox: [11.75, 104.20, 12.55, 104.95],
    center: [12.2500, 104.6667],
    coreRadiusDeg: 0.11,
  },
  {
    id: 'kampong-speu',
    name: { km: 'កំពង់ស្ពឺ', en: 'Kampong Speu' },
    region: 'central',
    bbox: [11.05, 103.85, 12.05, 104.82],
    center: [11.4533, 104.5209],
    coreRadiusDeg: 0.11,
  },
  {
    id: 'kampong-thom',
    name: { km: 'កំពង់ធំ', en: 'Kampong Thom' },
    region: 'central',
    bbox: [12.18, 104.35, 13.48, 105.75],
    center: [12.7111, 104.8887],
    coreRadiusDeg: 0.12,
  },
  {
    id: 'kandal',
    name: { km: 'កណ្ដាល', en: 'Kandal' },
    region: 'central',
    bbox: [10.95, 104.70, 11.90, 105.35],
    center: [11.4833, 104.9500],
    coreRadiusDeg: 0.12,
  },
  {
    id: 'takeo',
    name: { km: 'តាកែវ', en: 'Takeo' },
    region: 'southeast',
    bbox: [10.55, 104.50, 11.35, 105.12],
    center: [10.9908, 104.7850],
    coreRadiusDeg: 0.11,
  },
  {
    id: 'prey-veng',
    name: { km: 'ព្រៃវែង', en: 'Prey Veng' },
    region: 'southeast',
    bbox: [10.95, 105.05, 11.95, 105.78],
    center: [11.4868, 105.3253],
    coreRadiusDeg: 0.11,
  },
  {
    id: 'svay-rieng',
    name: { km: 'ស្វាយរៀង', en: 'Svay Rieng' },
    region: 'southeast',
    bbox: [10.80, 105.55, 11.65, 106.25],
    center: [11.0879, 105.7993],
    coreRadiusDeg: 0.11,
  },
  {
    id: 'tboung-khmum',
    name: { km: 'ត្បូងឃ្មុំ', en: 'Tboung Khmum' },
    region: 'southeast',
    bbox: [11.62, 105.45, 12.35, 106.45],
    center: [11.8891, 105.6581],
    coreRadiusDeg: 0.11,
  },
  {
    id: 'kratie',
    name: { km: 'ក្រចេះ', en: 'Kratie' },
    region: 'northeast',
    bbox: [12.05, 105.55, 13.35, 106.85],
    center: [12.4881, 106.0188],
    coreRadiusDeg: 0.11,
  },
  {
    id: 'mondulkiri',
    name: { km: 'មណ្ឌលគិរី', en: 'Mondulkiri' },
    region: 'northeast',
    bbox: [12.05, 106.35, 13.50, 107.62],
    center: [12.4558, 107.1881],
    coreRadiusDeg: 0.11,
  },
  {
    id: 'ratanakiri',
    name: { km: 'រតនគិរី', en: 'Ratanakiri' },
    region: 'northeast',
    bbox: [13.15, 106.55, 14.70, 107.65],
    center: [13.7394, 106.9873],
    coreRadiusDeg: 0.11,
  },
  {
    id: 'stung-treng',
    name: { km: 'ស្ទឹងត្រែង', en: 'Stung Treng' },
    region: 'northeast',
    bbox: [13.15, 105.45, 14.55, 106.75],
    center: [13.5259, 105.9683],
    coreRadiusDeg: 0.11,
  },
  {
    id: 'preah-vihear',
    name: { km: 'ព្រះវិហារ', en: 'Preah Vihear' },
    region: 'northeast',
    bbox: [13.10, 104.35, 14.45, 105.88],
    center: [13.8073, 104.9805],
    coreRadiusDeg: 0.11,
  },
  {
    id: 'oddar-meanchey',
    name: { km: 'ឧត្តរមានជ័យ', en: 'Oddar Meanchey' },
    region: 'northwest',
    bbox: [13.85, 103.05, 14.45, 104.45],
    center: [14.1818, 103.5176],
    coreRadiusDeg: 0.11,
  },
];

export function getProvinceById(id: string): CambodiaProvince | undefined {
  return CAMBODIA_PROVINCES.find((p) => p.id === id);
}

/** Find the province whose bounding box contains the given point (defaults to nearest center). */
export function findProvinceForPoint(lat: number, lng: number): CambodiaProvince {
  const inside = CAMBODIA_PROVINCES.find(
    (p) => lat >= p.bbox[0] && lat <= p.bbox[2] && lng >= p.bbox[1] && lng <= p.bbox[3]
  );
  if (inside) return inside;
  let best = CAMBODIA_PROVINCES[0];
  let bestDist = Infinity;
  for (const p of CAMBODIA_PROVINCES) {
    const d = Math.hypot(p.center[0] - lat, p.center[1] - lng);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}
