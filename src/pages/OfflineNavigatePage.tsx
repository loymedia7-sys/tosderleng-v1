import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Compass,
  Crosshair,
  Download,
  ExternalLink,
  MapPin,
  Navigation,
  Route as RouteIcon,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { useGpsTracking } from '../hooks/useGpsTracking';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { BATTAMBANG_CENTER, formatDistance, getGoogleMapsDirectionsUrl, haversineDistanceKm } from '../lib/geo';
import { pickLocalized } from '../lib/i18n';
import {
  deleteOfflineRoute,
  getAllOfflineDestinations,
  getAllOfflineProvinces,
  getAllOfflineRoutes,
  getAllRoadGraphs,
  type OfflineDestinationRecord,
  type OfflineProvinceRecord,
  type OfflineRouteRecord,
} from '../lib/offlineDb';
import { createOfflineAwareTileLayer } from '../lib/offlineMaps';
import {
  computeBearingDegrees,
  computeOfflineRoute,
  formatBearingCardinal,
  saveCalculatedRoute,
  type OfflineRouteResult,
} from '../lib/offlineRouting';
import { getProvinceById } from '../data/cambodiaProvinces';
import type { GeoCoordinates } from '../types';

export const OfflineNavigatePage: React.FC = () => {
  const { lang, destinations, showToast } = useApp();
  const [searchParams] = useSearchParams();
  const isOnline = useOnlineStatus();
  const gps = useGpsTracking(true);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const destLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);

  const [offlineDests, setOfflineDests] = useState<OfflineDestinationRecord[]>([]);
  const [offlineProvinces, setOfflineProvinces] = useState<OfflineProvinceRecord[]>([]);
  const [savedRoutes, setSavedRoutes] = useState<OfflineRouteRecord[]>([]);
  const [roadProvinceIds, setRoadProvinceIds] = useState<string[]>([]);

  const [selectedDestId, setSelectedDestId] = useState<string>(
    () => searchParams.get('dest') || ''
  );
  const [activeRoute, setActiveRoute] = useState<OfflineRouteResult | null>(null);
  const [activeSavedRoute, setActiveSavedRoute] = useState<OfflineRouteRecord | null>(null);
  const [calculatingRoute, setCalculatingRoute] = useState(false);
  const [followGps, setFollowGps] = useState(true);
  const [showSavedRoutesDrawer, setShowSavedRoutesDrawer] = useState(false);

  const provinceParam = searchParams.get('province');

  // Load all offline IndexedDB state
  useEffect(() => {
    Promise.all([
      getAllOfflineDestinations(),
      getAllOfflineProvinces(),
      getAllOfflineRoutes(),
      getAllRoadGraphs(),
    ]).then(([dests, provs, routes, graphs]) => {
      setOfflineDests(dests);
      setOfflineProvinces(provs.filter((p) => p.status === 'downloaded'));
      setSavedRoutes(routes);
      setRoadProvinceIds(graphs.map((g) => g.provinceId));

      const destParam = searchParams.get('dest');
      if (destParam) {
        setSelectedDestId(destParam);
      } else if (dests.length > 0 && !selectedDestId) {
        setSelectedDestId(dests[0].id);
      }
    });
  }, [searchParams]);

  // Target destination (prefer offline record, fall back to live catalog if online)
  const targetDestination = useMemo(() => {
    const offline = offlineDests.find((d) => d.id === selectedDestId || d.slug === selectedDestId);
    if (offline) return offline.destination;
    if (isOnline) {
      return destinations.find((d) => d.id === selectedDestId || d.slug === selectedDestId) || null;
    }
    return null;
  }, [offlineDests, destinations, selectedDestId, isOnline]);

  // Initialize Leaflet map with offline-aware tile layer
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialProv = provinceParam ? getProvinceById(provinceParam) : undefined;
    const initialCenter: [number, number] = initialProv
      ? initialProv.center
      : [BATTAMBANG_CENTER.latitude, BATTAMBANG_CENTER.longitude];

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: 12,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);
    createOfflineAwareTileLayer().addTo(map);

    destLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    map.on('dragstart', () => setFollowGps(false));

    return () => {
      map.remove();
      mapRef.current = null;
      userMarkerRef.current = null;
      accuracyCircleRef.current = null;
      destLayerRef.current = null;
      routeLayerRef.current = null;
    };
  }, [provinceParam]);

  // Update GPS marker & accuracy circle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !gps.coords) return;

    const latlng: [number, number] = [gps.coords.latitude, gps.coords.longitude];

    if (!userMarkerRef.current) {
      const icon = L.divIcon({
        className: 'tdl-pin-wrapper',
        html: `<div class="user-loc-pulse relative h-4 w-4 rounded-full border-2 border-white bg-sky-500 shadow-lg"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });
      userMarkerRef.current = L.marker(latlng, { icon, zIndexOffset: 1000 }).addTo(map);
    } else {
      userMarkerRef.current.setLatLng(latlng);
    }

    if (gps.accuracyMeters != null) {
      if (!accuracyCircleRef.current) {
        accuracyCircleRef.current = L.circle(latlng, {
          radius: Math.min(gps.accuracyMeters, 300),
          color: '#0EA5E9',
          fillColor: '#38BDF8',
          fillOpacity: 0.16,
          weight: 1.5,
        }).addTo(map);
      } else {
        accuracyCircleRef.current.setLatLng(latlng);
        accuracyCircleRef.current.setRadius(Math.min(gps.accuracyMeters, 300));
      }
    }

    if (followGps) {
      map.setView(latlng, Math.max(map.getZoom(), 13), { animate: true });
    }
  }, [gps.coords, gps.accuracyMeters, followGps]);

  // Render saved offline destination markers
  useEffect(() => {
    const layer = destLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    const list = offlineDests.map((r) => r.destination);
    if (targetDestination && !list.some((d) => d.id === targetDestination.id)) {
      list.push(targetDestination);
    }

    for (const dest of list) {
      const isTarget = targetDestination?.id === dest.id;
      const icon = L.divIcon({
        className: 'tdl-pin-wrapper',
        html: `<div class="tdl-pin ${isTarget ? 'selected' : ''}" style="width:${
          isTarget ? 38 : 30
        }px;height:${isTarget ? 38 : 30}px;background:${
          isTarget ? '#054722' : '#C5930B'
        };color:#fff;font-size:${isTarget ? 14 : 11}px;font-weight:800;">★</div>`,
        iconSize: [isTarget ? 38 : 30, isTarget ? 38 : 30],
        iconAnchor: [isTarget ? 19 : 15, isTarget ? 19 : 15],
      });
      const marker = L.marker([dest.location.latitude, dest.location.longitude], { icon });
      marker.on('click', () => {
        setSelectedDestId(dest.id);
        setActiveRoute(null);
        setActiveSavedRoute(null);
      });
      marker.bindTooltip(pickLocalized(dest.name, lang), { direction: 'top', offset: [0, -14] });
      marker.addTo(layer);
    }
  }, [offlineDests, targetDestination, lang]);

  // Render active offline route polyline (or straight-line guide when no road route)
  useEffect(() => {
    const layer = routeLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map) return;
    layer.clearLayers();

    const coordsToDraw =
      activeRoute?.status === 'ok'
        ? activeRoute.coordinates
        : activeSavedRoute?.coordinates || null;

    if (coordsToDraw && coordsToDraw.length >= 2) {
      const poly = L.polyline(coordsToDraw, {
        color: '#054722',
        weight: 5,
        opacity: 0.92,
      }).addTo(layer);
      map.fitBounds(poly.getBounds(), { padding: [48, 48] });
      return;
    }

    // Honest dashed straight-line bearing guide if user has GPS + target but no road route yet
    if (gps.coords && targetDestination) {
      L.polyline(
        [
          [gps.coords.latitude, gps.coords.longitude],
          [targetDestination.location.latitude, targetDestination.location.longitude],
        ],
        {
          color: '#C5930B',
          weight: 3,
          dashArray: '8, 8',
          opacity: 0.85,
        }
      ).addTo(layer);
    }
  }, [activeRoute, activeSavedRoute, gps.coords, targetDestination]);

  const effectiveOrigin: GeoCoordinates = gps.coords || BATTAMBANG_CENTER;

  const straightDistanceKm = useMemo(() => {
    if (!targetDestination || !gps.coords) return null;
    return haversineDistanceKm(gps.coords, targetDestination.location);
  }, [gps.coords, targetDestination]);

  const bearingLabel = useMemo(() => {
    if (!targetDestination || !gps.coords) return null;
    const deg = computeBearingDegrees(gps.coords, targetDestination.location);
    return `${Math.round(deg)}° ${formatBearingCardinal(deg, lang)}`;
  }, [gps.coords, targetDestination, lang]);

  const handleCalculateOfflineRoute = async () => {
    if (!targetDestination) return;
    setCalculatingRoute(true);
    setActiveSavedRoute(null);
    try {
      const result = await computeOfflineRoute(effectiveOrigin, targetDestination.location);
      setActiveRoute(result);
      if (result.status === 'ok') {
        const saved = await saveCalculatedRoute({
          destinationId: targetDestination.id,
          destinationNameKm: targetDestination.name.km,
          destinationNameEn: targetDestination.name.en,
          origin: effectiveOrigin,
          destination: targetDestination.location,
          result,
        });
        setSavedRoutes((prev) => [saved, ...prev]);
        showToast(
          lang === 'km'
            ? `បានគណនាផ្លូវអហ្វឡាញ (${formatDistance(result.distanceKm, lang)})`
            : `Offline road route ready (${formatDistance(result.distanceKm, lang)})`
        );
      } else if (result.status === 'no-road-data') {
        showToast(
          lang === 'km'
            ? 'មិនទាន់មានទិន្នន័យផ្លូវថ្នល់សម្រាប់តំបន់នេះទេ — សូមទាញយកនៅ Offline Center'
            : 'No downloaded road network for this area — download it in Offline Center'
        );
      } else {
        showToast(
          lang === 'km'
            ? 'រកមិនឃើញផ្លូវតភ្ជាប់ក្នុងទិន្នន័យអហ្វឡាញទេ'
            : 'No connected road path found in downloaded data'
        );
      }
    } finally {
      setCalculatingRoute(false);
    }
  };

  const handleDeleteSavedRoute = async (id: string) => {
    await deleteOfflineRoute(id);
    setSavedRoutes((prev) => prev.filter((r) => r.id !== id));
    if (activeSavedRoute?.id === id) setActiveSavedRoute(null);
  };

  return (
    <AppShell hideFooter fullBleed>
      <div className="relative flex h-[calc(100dvh-66px)] w-full flex-col overflow-hidden bg-[#FAF9F5] lg:h-[calc(100vh-64px)]">
        {/* Top Floating Status Bar */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-[450] flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-2">
            <Link
              to="/offline"
              className="flex h-10 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-[#054722] shadow-md ring-1 ring-[#E6E0D0]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{lang === 'km' ? 'មជ្ឈមណ្ឌលអហ្វឡាញ' : 'Offline Center'}</span>
            </Link>

            <span
              className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3 text-xs font-bold shadow-md ${
                isOnline
                  ? 'bg-emerald-50 text-emerald-900 ring-1 ring-emerald-200'
                  : 'bg-amber-50 text-amber-950 ring-1 ring-amber-300'
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {isOnline
                ? lang === 'km'
                  ? 'អនឡាញ'
                  : 'Online'
                : lang === 'km'
                ? 'អហ្វឡាញ (GPS សកម្ម)'
                : 'Offline (GPS Active)'}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowSavedRoutesDrawer((v) => !v)}
              className="flex h-10 items-center gap-1.5 rounded-xl bg-white px-3 text-xs font-bold text-[#054722] shadow-md ring-1 ring-[#E6E0D0]"
            >
              <Bookmark className="h-4 w-4 text-[#C5930B]" />
              <span>
                {lang === 'km' ? 'ផ្លូវបានរក្សាទុក' : 'Saved Routes'} ({savedRoutes.length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setFollowGps(true);
                gps.startTracking();
                if (gps.coords && mapRef.current) {
                  mapRef.current.flyTo([gps.coords.latitude, gps.coords.longitude], 14, {
                    duration: 0.5,
                  });
                }
              }}
              aria-label="Center on GPS"
              className={`flex h-10 w-10 items-center justify-center rounded-xl shadow-md ring-1 ring-[#E6E0D0] ${
                followGps ? 'bg-[#054722] text-[#F5C400]' : 'bg-white text-[#054722]'
              }`}
            >
              <Crosshair className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Map Canvas */}
        <div ref={mapContainerRef} className="h-full w-full flex-1" />

        {/* Honest warning if no offline maps are downloaded yet */}
        {offlineProvinces.length === 0 && !isOnline && (
          <div className="absolute left-3 right-3 top-16 z-[440] mx-auto max-w-md rounded-2xl bg-amber-50 p-3 text-xs font-semibold text-amber-950 shadow-lg ring-1 ring-amber-300">
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>
                {lang === 'km'
                  ? 'អ្នកមិនទាន់បានទាញយកផែនទីខេត្តណាមួយទេ។ GPS នៅតែដំណើរការ ប៉ុន្តែរូបភាពផែនទីនឹងមិនបង្ហាញពេលគ្មានអ៊ីនធឺណិតឡើយ។'
                  : 'No province maps downloaded yet. GPS tracking still works, but map tiles are not available offline.'}
              </span>
            </div>
          </div>
        )}

        {/* Saved Routes Drawer */}
        {showSavedRoutesDrawer && (
          <div className="absolute right-3 top-16 z-[460] max-h-[55vh] w-[calc(100%-24px)] max-w-sm overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl ring-1 ring-[#E6E0D0]">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#111E16]">
                {lang === 'km' ? 'ផ្លូវអហ្វឡាញដែលបានរក្សាទុក' : 'Saved Offline Routes'}
              </h3>
              <button
                type="button"
                onClick={() => setShowSavedRoutesDrawer(false)}
                className="text-xs font-bold text-[#6C8073]"
              >
                {lang === 'km' ? 'បិទ' : 'Close'}
              </button>
            </div>
            {savedRoutes.length === 0 ? (
              <p className="text-xs text-[#6C8073]">
                {lang === 'km'
                  ? 'មិនទាន់មានផ្លូវដែលបានរក្សាទុកទេ។ ចុច «គណនាផ្លូវអហ្វឡាញ» ដើម្បីរក្សាទុក។'
                  : 'No saved routes yet. Tap "Calculate Offline Route" to generate and save one.'}
              </p>
            ) : (
              <div className="space-y-2">
                {savedRoutes.map((route) => (
                  <div
                    key={route.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF9F5] p-2.5 ring-1 ring-[#E6E0D0]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setActiveRoute(null);
                        setActiveSavedRoute(route);
                        setSelectedDestId(route.destinationId);
                        setShowSavedRoutesDrawer(false);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="truncate text-xs font-extrabold text-[#111E16]">
                        {lang === 'km' ? route.destinationNameKm : route.destinationNameEn}
                      </div>
                      <div className="text-[11px] text-[#6C8073]">
                        {formatDistance(route.distanceKm, lang)} • ~{route.durationMinutes}{' '}
                        {lang === 'km' ? 'នាទី' : 'min'}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSavedRoute(route.id)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-rose-600 hover:bg-rose-50"
                      aria-label="Delete route"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Bottom Navigation Control Panel */}
        <div className="pointer-events-auto absolute inset-x-3 bottom-3 z-[450] mx-auto max-w-xl rounded-3xl bg-white p-4 shadow-2xl ring-1 ring-[#E6E0D0]">
          {/* Destination Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <label className="block text-[10px] font-bold uppercase tracking-wide text-[#6C8073]">
                {lang === 'km' ? 'គោលដៅរុករក' : 'Navigation Target'}
              </label>
              <select
                value={selectedDestId}
                onChange={(e) => {
                  setSelectedDestId(e.target.value);
                  setActiveRoute(null);
                  setActiveSavedRoute(null);
                }}
                className="mt-0.5 h-10 w-full rounded-xl bg-[#FAF9F5] px-3 text-xs font-bold text-[#111E16] ring-1 ring-[#E6E0D0] focus:outline-none focus:ring-2 focus:ring-[#054722]"
              >
                <option value="">
                  {lang === 'km' ? '-- ជ្រើសរើសទីកន្លែង --' : '-- Select destination --'}
                </option>
                {offlineDests.map((rec) => (
                  <option key={rec.id} value={rec.id}>
                    ★ {pickLocalized(rec.destination.name, lang)} (
                    {lang === 'km' ? 'អហ្វឡាញ' : 'Offline'})
                  </option>
                ))}
                {isOnline &&
                  destinations
                    .filter((d) => !offlineDests.some((o) => o.id === d.id))
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {pickLocalized(d.name, lang)}
                      </option>
                    ))}
              </select>
            </div>
          </div>

          {/* Live GPS Telemetry & Distance */}
          <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-[#FAF9F5] p-2.5 text-center ring-1 ring-[#E6E0D0]">
            <div>
              <div className="text-[10px] font-semibold text-[#6C8073]">
                {lang === 'km' ? 'ចម្ងាយ GPS' : 'GPS Distance'}
              </div>
              <div className="text-sm font-extrabold text-[#054722]">
                {activeRoute?.status === 'ok'
                  ? formatDistance(activeRoute.distanceKm, lang)
                  : activeSavedRoute
                  ? formatDistance(activeSavedRoute.distanceKm, lang)
                  : straightDistanceKm != null
                  ? formatDistance(straightDistanceKm, lang)
                  : '—'}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-[#6C8073]">
                {lang === 'km' ? 'ទិសដៅ / ល្បឿន' : 'Bearing / Speed'}
              </div>
              <div className="text-xs font-extrabold text-[#111E16]">
                {bearingLabel || (gps.speedKmh != null ? `${gps.speedKmh} km/h` : '—')}
              </div>
            </div>
            <div>
              <div className="text-[10px] font-semibold text-[#6C8073]">
                {lang === 'km' ? 'ស្ថានភាព GPS' : 'GPS Signal'}
              </div>
              <div className="text-xs font-extrabold text-[#111E16]">
                {gps.coords
                  ? `±${gps.accuracyMeters ?? '?'}m`
                  : gps.error === 'PERMISSION_DENIED'
                  ? lang === 'km'
                    ? 'បដិសេធ GPS'
                    : 'Denied'
                  : lang === 'km'
                  ? 'កំពុងរក...'
                  : 'Locating...'}
              </div>
            </div>
          </div>

          {/* Active Route Road Summary or Honest Status */}
          {activeRoute?.status === 'ok' && (
            <div className="mt-2.5 rounded-xl bg-[#E5F3EA] px-3 py-2 text-[11px] font-semibold text-[#054722]">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1 font-extrabold">
                  <RouteIcon className="h-3.5 w-3.5" />
                  {lang === 'km' ? 'ផ្លូវថ្នល់អហ្វឡាញ' : 'Offline Road Route'} • ~
                  {activeRoute.durationMinutes} {lang === 'km' ? 'នាទី' : 'min'}
                </span>
                <span>{formatDistance(activeRoute.distanceKm, lang)}</span>
              </div>
              {activeRoute.roadNames.length > 0 && (
                <div className="mt-1 truncate text-[10px] text-[#054722]/80">
                  {activeRoute.roadNames.join(' → ')}
                </div>
              )}
            </div>
          )}

          {activeRoute && activeRoute.status !== 'ok' && (
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-950 ring-1 ring-amber-200">
              <span>
                {activeRoute.status === 'no-road-data'
                  ? lang === 'km'
                    ? 'មិនទាន់មានទិន្នន័យផ្លូវថ្នល់អហ្វឡាញ — បង្ហាញតែចម្ងាយត្រង់ GPS។'
                    : 'Road network not downloaded — showing GPS straight-line bearing only.'
                  : lang === 'km'
                  ? 'រកមិនឃើញផ្លូវតភ្ជាប់ — បង្ហាញតែចម្ងាយត្រង់ GPS។'
                  : 'No connected road path found — showing GPS straight-line bearing.'}
              </span>
              <Link
                to="/offline"
                className="shrink-0 rounded-lg bg-[#054722] px-2.5 py-1 text-[10px] font-bold text-white"
              >
                <Download className="inline h-3 w-3" /> {lang === 'km' ? 'ទាញយក' : 'Download'}
              </Link>
            </div>
          )}

          {/* Action Buttons */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!targetDestination || calculatingRoute}
              onClick={handleCalculateOfflineRoute}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#054722] px-3 text-xs font-bold text-white transition hover:bg-[#0A5E2E] disabled:opacity-50"
            >
              <Compass className="h-4 w-4 text-[#F5C400]" />
              <span>
                {calculatingRoute
                  ? lang === 'km'
                    ? 'កំពុងគណនា...'
                    : 'Routing...'
                  : lang === 'km'
                  ? 'គណនាផ្លូវអហ្វឡាញ'
                  : 'Offline Road Route'}
              </span>
            </button>

            {isOnline && targetDestination ? (
              <a
                href={getGoogleMapsDirectionsUrl(targetDestination.location, gps.coords)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#F5C400] px-3 text-xs font-extrabold text-[#022B13] transition hover:bg-[#E5B300]"
              >
                <Navigation className="h-4 w-4" />
                <span>{lang === 'km' ? 'បើក Google Maps' : 'Open Google Maps'}</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <div className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#FAF9F5] px-3 text-[11px] font-bold text-[#6C8073] ring-1 ring-[#E6E0D0]">
                <MapPin className="h-3.5 w-3.5" />
                <span>
                  {roadProvinceIds.length > 0
                    ? lang === 'km'
                      ? `ផ្លូវអហ្វឡាញ: ${roadProvinceIds.length} ខេត្ត`
                      : `Roads ready: ${roadProvinceIds.length} prov.`
                    : lang === 'km'
                    ? 'គ្មានអ៊ីនធឺណិត (Google Maps បិទ)'
                    : 'Offline (Google Maps unavailable)'}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
};
