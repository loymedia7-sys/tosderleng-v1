import { getProvinceById } from '../data/cambodiaProvinces';
import { haversineDistanceKm } from './geo';
import {
  getAllRoadGraphs,
  getOfflineProvince,
  putOfflineProvince,
  putOfflineRoute,
  putRoadGraph,
  type OfflineRoadGraphRecord,
  type OfflineRouteRecord,
  type RoadGraphEdge,
} from './offlineDb';
import type { GeoCoordinates } from '../types';

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

interface OverpassNode {
  type: 'node';
  id: number;
  lat: number;
  lon: number;
}

interface OverpassWay {
  type: 'way';
  id: number;
  nodes: number[];
  tags?: {
    name?: string;
    ref?: string;
    highway?: string;
    oneway?: string;
  };
}

interface OverpassResponse {
  elements: Array<OverpassNode | OverpassWay>;
}

/**
 * Downloads drivable road network (motorway..unclassified + core residential)
 * for a Cambodian province via Overpass API and stores a compact graph in IndexedDB.
 */
export async function downloadProvinceRoadNetwork(
  provinceId: string
): Promise<OfflineRoadGraphRecord> {
  const province = getProvinceById(provinceId);
  if (!province) {
    throw new Error(`Unknown province: ${provinceId}`);
  }

  const [south, west, north, east] = province.bbox;
  const [cLat, cLng] = province.center;
  const r = province.coreRadiusDeg;
  const coreS = Math.max(south, cLat - r);
  const coreW = Math.max(west, cLng - r);
  const coreN = Math.min(north, cLat + r);
  const coreE = Math.min(east, cLng + r);

  // Query major highways across full province + secondary/residential roads around tourist core
  const query = `
    [out:json][timeout:35];
    (
      way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified)$"](${south},${west},${north},${east});
      way["highway"="residential"](${coreS},${coreW},${coreN},${coreE});
    );
    (._;>;);
    out body;
  `;

  let data: OverpassResponse | null = null;
  let lastError: unknown = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 32000);
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      window.clearTimeout(timeout);
      if (!res.ok) {
        lastError = new Error(`Overpass HTTP ${res.status}`);
        continue;
      }
      data = (await res.json()) as OverpassResponse;
      if (data?.elements?.length) break;
    } catch (err) {
      lastError = err;
    }
  }

  if (!data || !data.elements || data.elements.length === 0) {
    throw lastError instanceof Error
      ? lastError
      : new Error('Unable to download road network from Overpass API.');
  }

  const rawNodes = new Map<number, [number, number]>();
  const ways: OverpassWay[] = [];

  for (const el of data.elements) {
    if (el.type === 'node') {
      rawNodes.set(el.id, [
        Math.round(el.lat * 1e5) / 1e5,
        Math.round(el.lon * 1e5) / 1e5,
      ]);
    } else if (el.type === 'way' && el.nodes && el.nodes.length >= 2) {
      ways.push(el);
    }
  }

  const nodes: Record<string, [number, number]> = {};
  const edges: Record<string, RoadGraphEdge[]> = {};
  let edgeCount = 0;

  const addEdge = (fromId: string, toId: string, distKm: number, name?: string) => {
    if (!edges[fromId]) edges[fromId] = [];
    edges[fromId].push(name ? { to: toId, distKm, name } : { to: toId, distKm });
    edgeCount++;
  };

  for (const way of ways) {
    const roadName = way.tags?.name || way.tags?.ref;
    const isOneWay = way.tags?.oneway === 'yes' || way.tags?.oneway === '1';

    for (let i = 0; i < way.nodes.length - 1; i++) {
      const aNum = way.nodes[i];
      const bNum = way.nodes[i + 1];
      const aCoord = rawNodes.get(aNum);
      const bCoord = rawNodes.get(bNum);
      if (!aCoord || !bCoord) continue;

      const aId = String(aNum);
      const bId = String(bNum);
      nodes[aId] = aCoord;
      nodes[bId] = bCoord;

      const distKm = haversineDistanceKm(
        { latitude: aCoord[0], longitude: aCoord[1] },
        { latitude: bCoord[0], longitude: bCoord[1] }
      );
      if (distKm <= 0) continue;

      addEdge(aId, bId, distKm, roadName);
      if (!isOneWay) {
        addEdge(bId, aId, distKm, roadName);
      }
    }
  }

  const nodeCount = Object.keys(nodes).length;
  if (nodeCount === 0) {
    throw new Error('Road network response contained no valid road segments.');
  }

  const serializedBytes = new Blob([JSON.stringify({ nodes, edges })]).size;
  const graphRecord: OfflineRoadGraphRecord = {
    provinceId,
    bbox: province.bbox,
    nodes,
    edges,
    nodeCount,
    edgeCount,
    bytes: serializedBytes,
    downloadedAt: Date.now(),
  };

  await putRoadGraph(graphRecord);

  // Update province metadata so Offline Center reflects road-network availability
  const existingProv = await getOfflineProvince(provinceId);
  if (existingProv) {
    await putOfflineProvince({
      ...existingProv,
      roadNetworkDownloaded: true,
      roadBytes: serializedBytes,
      roadNodeCount: nodeCount,
      roadEdgeCount: edgeCount,
      updatedAt: Date.now(),
    });
  } else {
    await putOfflineProvince({
      provinceId,
      status: 'idle',
      downloadedTiles: 0,
      totalTiles: 0,
      failedTiles: 0,
      downloadedBytes: 0,
      tileUrls: [],
      roadNetworkDownloaded: true,
      roadBytes: serializedBytes,
      roadNodeCount: nodeCount,
      roadEdgeCount: edgeCount,
      updatedAt: Date.now(),
    });
  }

  return graphRecord;
}

export interface OfflineRouteResult {
  status: 'ok' | 'no-road-data' | 'no-path-found';
  coordinates: [number, number][];
  distanceKm: number;
  durationMinutes: number;
  roadNames: string[];
  provinceIds: string[];
  snapOriginKm?: number;
  snapDestKm?: number;
}

/** Simple binary min-heap for fast A* search on client devices */
class MinHeap {
  private items: Array<{ id: string; f: number }> = [];

  get size(): number {
    return this.items.length;
  }

  push(id: string, f: number): void {
    this.items.push({ id, f });
    let idx = this.items.length - 1;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.items[parent].f <= this.items[idx].f) break;
      [this.items[parent], this.items[idx]] = [this.items[idx], this.items[parent]];
      idx = parent;
    }
  }

  pop(): { id: string; f: number } | undefined {
    if (this.items.length === 0) return undefined;
    const top = this.items[0];
    const last = this.items.pop()!;
    if (this.items.length > 0) {
      this.items[0] = last;
      let idx = 0;
      const len = this.items.length;
      while (true) {
        let smallest = idx;
        const left = (idx << 1) + 1;
        const right = left + 1;
        if (left < len && this.items[left].f < this.items[smallest].f) smallest = left;
        if (right < len && this.items[right].f < this.items[smallest].f) smallest = right;
        if (smallest === idx) break;
        [this.items[idx], this.items[smallest]] = [this.items[smallest], this.items[idx]];
        idx = smallest;
      }
    }
    return top;
  }
}

/**
 * Computes a real road-following route completely offline using A* over
 * downloaded province road graphs stored in IndexedDB.
 *
 * Strictly honest: returns `no-road-data` if no downloaded road graph covers
 * the origin/destination, and `no-path-found` if no connected road path exists.
 */
export async function computeOfflineRoute(
  origin: GeoCoordinates,
  destination: GeoCoordinates
): Promise<OfflineRouteResult> {
  const graphs = await getAllRoadGraphs();
  if (graphs.length === 0) {
    return {
      status: 'no-road-data',
      coordinates: [],
      distanceKm: 0,
      durationMinutes: 0,
      roadNames: [],
      provinceIds: [],
    };
  }

  // Merge all downloaded road graphs (supports cross-border travel when multiple provinces downloaded)
  const mergedNodes: Record<string, [number, number]> = {};
  const mergedEdges: Record<string, RoadGraphEdge[]> = {};
  const provinceIds: string[] = [];

  for (const g of graphs) {
    provinceIds.push(g.provinceId);
    Object.assign(mergedNodes, g.nodes);
    for (const [k, list] of Object.entries(g.edges)) {
      if (!mergedEdges[k]) {
        mergedEdges[k] = list.slice();
      } else {
        mergedEdges[k].push(...list);
      }
    }
  }

  // Find nearest road nodes to origin & destination
  let startId: string | null = null;
  let startDist = Infinity;
  let goalId: string | null = null;
  let goalDist = Infinity;

  for (const [id, coord] of Object.entries(mergedNodes)) {
    const dStart = haversineDistanceKm(origin, { latitude: coord[0], longitude: coord[1] });
    if (dStart < startDist) {
      startDist = dStart;
      startId = id;
    }
    const dGoal = haversineDistanceKm(destination, { latitude: coord[0], longitude: coord[1] });
    if (dGoal < goalDist) {
      goalDist = dGoal;
      goalId = id;
    }
  }

  // If either endpoint is > 15 km from any downloaded road node, we do not have road coverage there
  if (!startId || !goalId || startDist > 15 || goalDist > 15) {
    return {
      status: 'no-road-data',
      coordinates: [],
      distanceKm: 0,
      durationMinutes: 0,
      roadNames: [],
      provinceIds,
      snapOriginKm: startDist,
      snapDestKm: goalDist,
    };
  }

  const goalCoord = mergedNodes[goalId];
  const heuristic = (nodeId: string): number => {
    const c = mergedNodes[nodeId];
    return haversineDistanceKm(
      { latitude: c[0], longitude: c[1] },
      { latitude: goalCoord[0], longitude: goalCoord[1] }
    );
  };

  const open = new MinHeap();
  const gScore = new Map<string, number>();
  const cameFrom = new Map<string, { prev: string; roadName?: string }>();
  const closed = new Set<string>();

  gScore.set(startId, 0);
  open.push(startId, heuristic(startId));

  let found = false;
  let iterations = 0;
  const MAX_ITERATIONS = 120000;

  while (open.size > 0 && iterations < MAX_ITERATIONS) {
    iterations++;
    const current = open.pop()!;
    if (current.id === goalId) {
      found = true;
      break;
    }
    if (closed.has(current.id)) continue;
    closed.add(current.id);

    const currG = gScore.get(current.id) ?? Infinity;
    const neighbors = mergedEdges[current.id];
    if (!neighbors) continue;

    for (const edge of neighbors) {
      if (closed.has(edge.to)) continue;
      const tentativeG = currG + edge.distKm;
      if (tentativeG < (gScore.get(edge.to) ?? Infinity)) {
        gScore.set(edge.to, tentativeG);
        cameFrom.set(edge.to, { prev: current.id, roadName: edge.name });
        open.push(edge.to, tentativeG + heuristic(edge.to));
      }
    }
  }

  if (!found) {
    return {
      status: 'no-path-found',
      coordinates: [],
      distanceKm: 0,
      durationMinutes: 0,
      roadNames: [],
      provinceIds,
      snapOriginKm: startDist,
      snapDestKm: goalDist,
    };
  }

  // Reconstruct polyline & unique road names along the path
  const coordinates: [number, number][] = [];
  const roadNames: string[] = [];
  let curr: string | undefined = goalId;

  while (curr) {
    const coord = mergedNodes[curr];
    if (coord) coordinates.push(coord);
    const step = cameFrom.get(curr);
    if (step?.roadName && roadNames[roadNames.length - 1] !== step.roadName) {
      roadNames.push(step.roadName);
    }
    curr = step?.prev;
  }

  coordinates.reverse();
  roadNames.reverse();

  // Include exact start/end markers if slightly offset from road centerline
  if (startDist > 0.02) {
    coordinates.unshift([origin.latitude, origin.longitude]);
  }
  if (goalDist > 0.02) {
    coordinates.push([destination.latitude, destination.longitude]);
  }

  const totalDistKm = Math.round(((gScore.get(goalId) ?? 0) + startDist + goalDist) * 10) / 10;
  // Estimate provincial driving speed ~40 km/h
  const durationMinutes = Math.max(1, Math.round((totalDistKm / 40) * 60));

  return {
    status: 'ok',
    coordinates,
    distanceKm: totalDistKm,
    durationMinutes,
    roadNames: roadNames.slice(0, 12),
    provinceIds,
    snapOriginKm: startDist,
    snapDestKm: goalDist,
  };
}

export async function saveCalculatedRoute(params: {
  destinationId: string;
  destinationNameKm: string;
  destinationNameEn: string;
  origin: GeoCoordinates;
  destination: GeoCoordinates;
  result: OfflineRouteResult;
}): Promise<OfflineRouteRecord> {
  const record: OfflineRouteRecord = {
    id: `route_${params.destinationId}_${Date.now()}`,
    destinationId: params.destinationId,
    destinationNameKm: params.destinationNameKm,
    destinationNameEn: params.destinationNameEn,
    origin: params.origin,
    destination: params.destination,
    coordinates: params.result.coordinates,
    distanceKm: params.result.distanceKm,
    durationMinutes: params.result.durationMinutes,
    roadNames: params.result.roadNames,
    provinceIds: params.result.provinceIds,
    createdAt: Date.now(),
  };
  await putOfflineRoute(record);
  return record;
}

/** Computes compass bearing (0-360 degrees) from origin to destination */
export function computeBearingDegrees(from: GeoCoordinates, to: GeoCoordinates): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const lat1 = toRad(from.latitude);
  const lat2 = toRad(to.latitude);
  const dLon = toRad(to.longitude - from.longitude);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function formatBearingCardinal(deg: number, lang: 'km' | 'en'): string {
  const dirsEn = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const dirsKm = ['ជើង', 'ឦសាន', 'កើត', 'អាគ្នេយ៍', 'ត្បូង', 'និរតី', 'លិច', 'ពាយ័ព្យ'];
  const idx = Math.round(deg / 45) % 8;
  return lang === 'km' ? dirsKm[idx] : dirsEn[idx];
}
