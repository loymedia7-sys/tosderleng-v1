import type { GeoCoordinates, Language } from '../types';
import type { VehicleType } from '../types/liveFriends';
import { haversineDistanceKm } from './geo';
import { computeBearingDegrees, computeOfflineRoute } from './offlineRouting';

export type ManeuverIconType =
  | 'depart'
  | 'straight'
  | 'slight-left'
  | 'left'
  | 'sharp-left'
  | 'slight-right'
  | 'right'
  | 'sharp-right'
  | 'uturn'
  | 'roundabout'
  | 'arrive';

export interface RouteTurnStep {
  id: string;
  instructionKm: string;
  instructionEn: string;
  roadName: string;
  distanceMeters: number;
  durationSeconds: number;
  maneuverType: ManeuverIconType;
  location: [number, number]; // [lat, lng]
}

export interface GoDirectRouteOption {
  id: string;
  vehicle: VehicleType;
  source: 'osrm-online' | 'offline-graph';
  /** Discloses when a vehicle shares an underlying public OSRM profile */
  profileNote?: string;
  coordinates: [number, number][]; // [lat, lng]
  distanceKm: number;
  durationSeconds: number;
  summary: string;
  steps: RouteTurnStep[];
}

export interface GoDirectRouteResponse {
  status: 'ok' | 'offline-no-data' | 'no-route' | 'network-error';
  routes: GoDirectRouteOption[];
  errorMessage?: string;
}

interface OsrmStep {
  distance: number;
  duration: number;
  name?: string;
  ref?: string;
  maneuver: {
    type: string;
    modifier?: string;
    location: [number, number]; // [lng, lat]
    exit?: number;
  };
}

interface OsrmRoute {
  distance: number;
  duration: number;
  geometry: {
    type: 'LineString';
    coordinates: [number, number][]; // [lng, lat]
  };
  legs: Array<{
    summary?: string;
    steps: OsrmStep[];
  }>;
}

interface OsrmResponse {
  code: string;
  routes?: OsrmRoute[];
}

function mapOsrmManeuver(type: string, modifier?: string): ManeuverIconType {
  if (type === 'depart') return 'depart';
  if (type === 'arrive') return 'arrive';
  if (type === 'roundabout' || type === 'rotary' || type === 'exit roundabout') {
    return 'roundabout';
  }
  if (modifier === 'uturn') return 'uturn';
  if (modifier === 'sharp left') return 'sharp-left';
  if (modifier === 'left') return 'left';
  if (modifier === 'slight left') return 'slight-left';
  if (modifier === 'sharp right') return 'sharp-right';
  if (modifier === 'right') return 'right';
  if (modifier === 'slight right') return 'slight-right';
  return 'straight';
}

function formatManeuverText(
  icon: ManeuverIconType,
  roadName: string,
  exit?: number
): { km: string; en: string } {
  const ontoKm = roadName ? ` ទៅកាន់ ${roadName}` : '';
  const ontoEn = roadName ? ` onto ${roadName}` : '';

  switch (icon) {
    case 'depart':
      return {
        km: `ចាប់ផ្តើមដំណើរ${ontoKm}`,
        en: `Head out${ontoEn}`,
      };
    case 'arrive':
      return {
        km: 'មកដល់គោលដៅរបស់អ្នកហើយ',
        en: 'Arrive at your destination',
      };
    case 'left':
      return {
        km: `បត់ឆ្វេង${ontoKm}`,
        en: `Turn left${ontoEn}`,
      };
    case 'slight-left':
      return {
        km: `ប្រកាន់ឆ្វេងបន្តិច${ontoKm}`,
        en: `Keep slight left${ontoEn}`,
      };
    case 'sharp-left':
      return {
        km: `បត់ឆ្វេងខ្លាំង${ontoKm}`,
        en: `Make a sharp left${ontoEn}`,
      };
    case 'right':
      return {
        km: `បត់ស្តាំ${ontoKm}`,
        en: `Turn right${ontoEn}`,
      };
    case 'slight-right':
      return {
        km: `ប្រកាន់ស្តាំបន្តិច${ontoKm}`,
        en: `Keep slight right${ontoEn}`,
      };
    case 'sharp-right':
      return {
        km: `បត់ស្តាំខ្លាំង${ontoKm}`,
        en: `Make a sharp right${ontoEn}`,
      };
    case 'uturn':
      return {
        km: `បត់ត្រឡប់ក្រោយ${ontoKm}`,
        en: `Make a U-turn${ontoEn}`,
      };
    case 'roundabout':
      return {
        km: exit
          ? `ចូលរង្វង់មូល ហើយចេញតាមច្រកទី ${exit}${ontoKm}`
          : `ឆ្លងកាត់រង្វង់មូល${ontoKm}`,
        en: exit
          ? `At the roundabout, take exit ${exit}${ontoEn}`
          : `Continue through roundabout${ontoEn}`,
      };
    default:
      return {
        km: `បន្តត្រង់${ontoKm}`,
        en: `Continue straight${ontoEn}`,
      };
  }
}

/**
 * Generates honest geometric turn-by-turn steps from an offline A* road polyline
 * by measuring real bearing changes at vertices along the downloaded road graph.
 */
function buildOfflineTurnSteps(
  coords: [number, number][],
  roadNames: string[],
  vehicle: VehicleType
): RouteTurnStep[] {
  if (coords.length < 2) return [];
  const speedKmh =
    vehicle === 'car' ? 42 : vehicle === 'motorcycle' ? 38 : vehicle === 'bicycle' ? 16 : 4.8;

  const steps: RouteTurnStep[] = [];
  let accumKm = 0;
  let stepStartIdx = 0;
  let roadIdx = 0;

  const firstRoad = roadNames[0] || '';
  const departTxt = formatManeuverText('depart', firstRoad);
  steps.push({
    id: 'offline-step-0',
    instructionKm: departTxt.km,
    instructionEn: departTxt.en,
    roadName: firstRoad,
    distanceMeters: 0,
    durationSeconds: 0,
    maneuverType: 'depart',
    location: coords[0],
  });

  for (let i = 1; i < coords.length - 1; i++) {
    const segKm = haversineDistanceKm(
      { latitude: coords[i - 1][0], longitude: coords[i - 1][1] },
      { latitude: coords[i][0], longitude: coords[i][1] }
    );
    accumKm += segKm;

    // Measure turn angle using a ~30m lookback/lookahead window to avoid tiny OSM vertex jitter
    const prev = coords[Math.max(stepStartIdx, i - 1)];
    const curr = coords[i];
    const next = coords[i + 1];
    const b1 = computeBearingDegrees(
      { latitude: prev[0], longitude: prev[1] },
      { latitude: curr[0], longitude: curr[1] }
    );
    const b2 = computeBearingDegrees(
      { latitude: curr[0], longitude: curr[1] },
      { latitude: next[0], longitude: next[1] }
    );

    let delta = ((b2 - b1 + 540) % 360) - 180; // -180..180 (+ right, - left)
    const absDelta = Math.abs(delta);

    if (absDelta >= 32 && accumKm >= 0.08) {
      let maneuver: ManeuverIconType = 'straight';
      if (absDelta >= 145) maneuver = 'uturn';
      else if (delta <= -110) maneuver = 'sharp-left';
      else if (delta <= -38) maneuver = 'left';
      else if (delta < -18) maneuver = 'slight-left';
      else if (delta >= 110) maneuver = 'sharp-right';
      else if (delta >= 38) maneuver = 'right';
      else if (delta > 18) maneuver = 'slight-right';

      // Assign accumulated distance to previous step
      const prevStep = steps[steps.length - 1];
      prevStep.distanceMeters = Math.round(accumKm * 1000);
      prevStep.durationSeconds = Math.round((accumKm / speedKmh) * 3600);

      roadIdx = Math.min(roadIdx + 1, Math.max(0, roadNames.length - 1));
      const rName = roadNames[roadIdx] || '';
      const txt = formatManeuverText(maneuver, rName);
      steps.push({
        id: `offline-step-${steps.length}`,
        instructionKm: txt.km,
        instructionEn: txt.en,
        roadName: rName,
        distanceMeters: 0,
        durationSeconds: 0,
        maneuverType: maneuver,
        location: curr,
      });

      accumKm = 0;
      stepStartIdx = i;
    }
  }

  // Final leg to destination
  const lastSegKm = haversineDistanceKm(
    { latitude: coords[coords.length - 2][0], longitude: coords[coords.length - 2][1] },
    { latitude: coords[coords.length - 1][0], longitude: coords[coords.length - 1][1] }
  );
  accumKm += lastSegKm;
  const lastAction = steps[steps.length - 1];
  lastAction.distanceMeters = Math.round(accumKm * 1000);
  lastAction.durationSeconds = Math.round((accumKm / speedKmh) * 3600);

  const arriveTxt = formatManeuverText('arrive', '');
  steps.push({
    id: `offline-step-${steps.length}`,
    instructionKm: arriveTxt.km,
    instructionEn: arriveTxt.en,
    roadName: '',
    distanceMeters: 0,
    durationSeconds: 0,
    maneuverType: 'arrive',
    location: coords[coords.length - 1],
  });

  return steps;
}

/**
 * Requests real routes for the selected transportation profile.
 * - Online: queries profile-specific OSRM endpoints (routed-car, routed-bike, routed-foot)
 *   with real turn-by-turn maneuvers & alternative routes.
 * - Offline (or when `preferOffline` is true): uses downloaded IndexedDB road graph + A*.
 */
export async function fetchGoDirectRoutes(params: {
  origin: GeoCoordinates;
  destination: GeoCoordinates;
  vehicle: VehicleType;
  avoidUnsuitable?: boolean;
  preferOffline?: boolean;
}): Promise<GoDirectRouteResponse> {
  const { origin, destination, vehicle, avoidUnsuitable = false, preferOffline = false } = params;
  const isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;

  // Offline routing path
  if (!isOnline || preferOffline) {
    const offline = await computeOfflineRoute(origin, destination);
    if (offline.status === 'ok') {
      const speedKmh =
        vehicle === 'car' ? 42 : vehicle === 'motorcycle' ? 38 : vehicle === 'bicycle' ? 16 : 4.8;
      const durationSeconds = Math.max(60, Math.round((offline.distanceKm / speedKmh) * 3600));
      const steps = buildOfflineTurnSteps(offline.coordinates, offline.roadNames, vehicle);
      return {
        status: 'ok',
        routes: [
          {
            id: `offline-${vehicle}-${Date.now()}`,
            vehicle,
            source: 'offline-graph',
            profileNote: 'offline-road-graph',
            coordinates: offline.coordinates,
            distanceKm: offline.distanceKm,
            durationSeconds,
            summary: offline.roadNames.slice(0, 2).join(' → ') || 'Offline road route',
            steps,
          },
        ],
      };
    }

    return {
      status: 'offline-no-data',
      routes: [],
      errorMessage:
        offline.status === 'no-road-data' ? 'OFFLINE_ROAD_DATA_MISSING' : 'OFFLINE_NO_PATH',
    };
  }

  // Online OSRM profile endpoints
  const coordStr = `${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}`;
  const excludeParams: string[] = [];
  if (avoidUnsuitable) {
    if (vehicle === 'motorcycle') excludeParams.push('motorway');
    else if (vehicle === 'car') excludeParams.push('ferry');
  }
  const excludeQuery = excludeParams.length > 0 ? `&exclude=${excludeParams.join(',')}` : '';
  const query = `overview=full&geometries=geojson&alternatives=true&steps=true${excludeQuery}`;

  const endpoints: Array<{ url: string; note?: string }> =
    vehicle === 'bicycle'
      ? [{ url: `https://routing.openstreetmap.de/routed-bike/route/v1/driving/${coordStr}?${query}` }]
      : vehicle === 'walking'
      ? [{ url: `https://routing.openstreetmap.de/routed-foot/route/v1/driving/${coordStr}?${query}` }]
      : vehicle === 'motorcycle'
      ? [
          {
            url: `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordStr}?${query}`,
            note: 'motorcycle-car-network',
          },
          {
            url: `https://router.project-osrm.org/route/v1/driving/${coordStr}?${query}`,
            note: 'motorcycle-car-network',
          },
        ]
      : [
          { url: `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coordStr}?${query}` },
          { url: `https://router.project-osrm.org/route/v1/driving/${coordStr}?${query}` },
        ];

  let osrmData: OsrmResponse | null = null;
  let usedNote: string | undefined;

  for (const ep of endpoints) {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 12000);
      const res = await fetch(ep.url, { signal: controller.signal });
      window.clearTimeout(timeout);
      if (!res.ok) continue;
      const json = (await res.json()) as OsrmResponse;
      if (json.code === 'Ok' && json.routes && json.routes.length > 0) {
        osrmData = json;
        usedNote = ep.note;
        break;
      }
    } catch {
      // Try next endpoint
    }
  }

  if (!osrmData || !osrmData.routes || osrmData.routes.length === 0) {
    // Graceful fallback to downloaded offline road graph if online routing server fails
    const offline = await computeOfflineRoute(origin, destination);
    if (offline.status === 'ok') {
      const speedKmh =
        vehicle === 'car' ? 42 : vehicle === 'motorcycle' ? 38 : vehicle === 'bicycle' ? 16 : 4.8;
      return {
        status: 'ok',
        routes: [
          {
            id: `offline-fallback-${Date.now()}`,
            vehicle,
            source: 'offline-graph',
            profileNote: 'offline-road-graph',
            coordinates: offline.coordinates,
            distanceKm: offline.distanceKm,
            durationSeconds: Math.max(60, Math.round((offline.distanceKm / speedKmh) * 3600)),
            summary: offline.roadNames.slice(0, 2).join(' → ') || 'Offline road route',
            steps: buildOfflineTurnSteps(offline.coordinates, offline.roadNames, vehicle),
          },
        ],
      };
    }

    return {
      status: 'network-error',
      routes: [],
      errorMessage: 'ROUTING_SERVER_UNAVAILABLE',
    };
  }

  const routes: GoDirectRouteOption[] = osrmData.routes.slice(0, 3).map((r, idx) => {
    const coords: [number, number][] = r.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
    const rawSteps = r.legs[0]?.steps || [];
    const steps: RouteTurnStep[] = rawSteps.map((s, sIdx) => {
      const roadName = s.name || s.ref || '';
      const icon = mapOsrmManeuver(s.maneuver.type, s.maneuver.modifier);
      const txt = formatManeuverText(icon, roadName, s.maneuver.exit);
      return {
        id: `osrm-${idx}-step-${sIdx}`,
        instructionKm: txt.km,
        instructionEn: txt.en,
        roadName,
        distanceMeters: Math.round(s.distance),
        durationSeconds: Math.round(s.duration),
        maneuverType: icon,
        location: [s.maneuver.location[1], s.maneuver.location[0]],
      };
    });

    // Slight realistic adjustment for Cambodia motorcycle speed on car road network (~0.95x duration)
    const durationSeconds =
      vehicle === 'motorcycle' ? Math.round(r.duration * 0.95) : Math.round(r.duration);

    return {
      id: `osrm-${vehicle}-${idx}-${Date.now()}`,
      vehicle,
      source: 'osrm-online',
      profileNote: usedNote,
      coordinates: coords,
      distanceKm: Math.round((r.distance / 1000) * 10) / 10,
      durationSeconds,
      summary: r.legs[0]?.summary || (idx === 0 ? 'Fastest route' : `Alternative ${idx}`),
      steps,
    };
  });

  return { status: 'ok', routes };
}

/**
 * Computes minimum distance in km from a GPS point to the closest vertex on the route polyline.
 */
export function distanceFromRouteKm(
  point: GeoCoordinates,
  coordinates: [number, number][]
): { minDistanceKm: number; closestIndex: number } {
  let minDistanceKm = Infinity;
  let closestIndex = 0;
  for (let i = 0; i < coordinates.length; i++) {
    const d = haversineDistanceKm(point, {
      latitude: coordinates[i][0],
      longitude: coordinates[i][1],
    });
    if (d < minDistanceKm) {
      minDistanceKm = d;
      closestIndex = i;
    }
  }
  return { minDistanceKm, closestIndex };
}

/**
 * Computes remaining distance along the route polyline starting at closestIndex.
 */
export function computeRemainingRouteKm(
  coordinates: [number, number][],
  fromIndex: number
): number {
  let total = 0;
  for (let i = Math.max(0, fromIndex); i < coordinates.length - 1; i++) {
    total += haversineDistanceKm(
      { latitude: coordinates[i][0], longitude: coordinates[i][1] },
      { latitude: coordinates[i + 1][0], longitude: coordinates[i + 1][1] }
    );
  }
  return Math.round(total * 10) / 10;
}

export function formatDuration(seconds: number, lang: Language): string {
  const mins = Math.max(1, Math.round(seconds / 60));
  if (mins < 60) {
    return lang === 'km' ? `${mins} នាទី` : `${mins} min`;
  }
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (rem === 0) {
    return lang === 'km' ? `${hrs} ម៉ោង` : `${hrs} hr`;
  }
  return lang === 'km' ? `${hrs} ម៉ោង ${rem} នាទី` : `${hrs} hr ${rem} min`;
}

export function formatEtaTime(durationSeconds: number): string {
  const arrival = new Date(Date.now() + durationSeconds * 1000);
  return arrival.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
