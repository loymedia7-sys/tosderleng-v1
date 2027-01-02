import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  CloudOff,
  CornerUpLeft,
  CornerUpRight,
  Crosshair,
  Download,
  ExternalLink,
  Flag,
  List,
  Maximize2,
  Minimize2,
  Minus,
  Navigation,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { useGpsTracking } from '../hooks/useGpsTracking';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import {
  BATTAMBANG_CENTER,
  formatDistance,
  getGoogleMapsDirectionsUrl,
  haversineDistanceKm,
} from '../lib/geo';
import { pickLocalized } from '../lib/i18n';
import { createOfflineAwareTileLayer } from '../lib/offlineMaps';
import { getOfflineDestinationBySlug, type OfflineDestinationRecord } from '../lib/offlineDb';
import {
  computeRemainingRouteKm,
  distanceFromRouteKm,
  fetchGoDirectRoutes,
  formatDuration,
  formatEtaTime,
  type GoDirectRouteOption,
  type ManeuverIconType,
} from '../lib/goDirectRouting';
import { VEHICLE_META, type VehicleType } from '../types/liveFriends';
import type { GeoCoordinates } from '../types';

const VEHICLES: VehicleType[] = ['car', 'motorcycle', 'bicycle', 'walking'];

function ManeuverIcon({ type, className = 'h-6 w-6' }: { type: ManeuverIconType; className?: string }) {
  switch (type) {
    case 'left':
    case 'slight-left':
    case 'sharp-left':
      return <CornerUpLeft className={className} />;
    case 'right':
    case 'slight-right':
    case 'sharp-right':
      return <CornerUpRight className={className} />;
    case 'uturn':
      return <RotateCcw className={className} />;
    case 'arrive':
      return <Flag className={className} />;
    default:
      return <ArrowUp className={className} />;
  }
}

export const GoDirectPage: React.FC = () => {
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { lang, destinations, showToast } = useApp();
  const isOnline = useOnlineStatus();
  const gps = useGpsTracking(true);

  const rootRef = useRef<HTMLDivElement>(null);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);
  const lastRerouteAtRef = useRef<number>(0);

  const [offlineDestRecord, setOfflineDestRecord] = useState<OfflineDestinationRecord | null>(null);
  const [vehicle, setVehicle] = useState<VehicleType>('motorcycle');
  const [avoidUnsuitable, setAvoidUnsuitable] = useState(false);
  const [routes, setRoutes] = useState<GoDirectRouteOption[]>([]);
  const [selectedRouteIdx, setSelectedRouteIdx] = useState(0);
  const [routeStatus, setRouteStatus] = useState<
    'idle' | 'loading' | 'ok' | 'offline-no-data' | 'error'
  >('idle');
  const [navigating, setNavigating] = useState(false);
  const [followUser, setFollowUser] = useState(true);
  const [showStepsDrawer, setShowStepsDrawer] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Load offline destination fallback by slug if offline
  useEffect(() => {
    if (!slug) return;
    getOfflineDestinationBySlug(slug)
      .then((rec) => setOfflineDestRecord(rec || null))
      .catch(() => {});
  }, [slug]);

  // Resolve verified destination coordinates (from catalog, offline DB, or explicit lat/lng query params)
  const target = useMemo<{
    nameKm: string;
    nameEn: string;
    address: string;
    coords: GeoCoordinates;
  } | null>(() => {
    if (slug) {
      const live = destinations.find((d) => d.slug === slug);
      const d = live || offlineDestRecord?.destination;
      if (d && Number.isFinite(d.location.latitude) && Number.isFinite(d.location.longitude)) {
        return {
          nameKm: d.name.km,
          nameEn: d.name.en,
          address: d.location.address || '',
          coords: d.location,
        };
      }
    }
    const lat = Number(searchParams.get('lat'));
    const lng = Number(searchParams.get('lng'));
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && (lat !== 0 || lng !== 0)) {
      const qName = searchParams.get('name') || 'Destination';
      return {
        nameKm: qName,
        nameEn: qName,
        address: `${lat.toFixed(5)}, ${lng.toFixed(5)}`,
        coords: { latitude: lat, longitude: lng },
      };
    }
    return null;
  }, [slug, destinations, offlineDestRecord, searchParams]);

  useEffect(() => {
    if (target) {
      document.title = `${lang === 'km' ? 'បង្ហាញផ្លូវ' : 'Go Direct'}: ${
        lang === 'km' ? target.nameKm : target.nameEn
      } — តោះដើរលេង`;
    }
  }, [target, lang]);

  const effectiveOrigin: GeoCoordinates = gps.coords || BATTAMBANG_CENTER;
  const usingFallbackOrigin = !gps.coords;

  const activeRoute = routes[selectedRouteIdx] || null;

  // Request routes whenever origin fix (initial), destination, vehicle, or avoidUnsuitable changes
  const requestRoutes = useCallback(
    async (originCoord: GeoCoordinates, silent = false) => {
      if (!target) return;
      if (!silent) setRouteStatus('loading');
      const res = await fetchGoDirectRoutes({
        origin: originCoord,
        destination: target.coords,
        vehicle,
        avoidUnsuitable,
      });

      if (res.status === 'ok' && res.routes.length > 0) {
        setRoutes(res.routes);
        setSelectedRouteIdx(0);
        setRouteStatus('ok');
      } else if (res.status === 'offline-no-data') {
        setRoutes([]);
        setRouteStatus('offline-no-data');
      } else {
        setRoutes([]);
        setRouteStatus('error');
      }
    },
    [target, vehicle, avoidUnsuitable]
  );

  // Initial route fetch & re-fetch when transportation profile or avoid-unsuitable changes
  const hasFetchedForGpsRef = useRef(false);
  useEffect(() => {
    if (!target) return;
    requestRoutes(effectiveOrigin);
  }, [target?.coords.latitude, target?.coords.longitude, vehicle, avoidUnsuitable, isOnline]);

  // Re-fetch once when real GPS lock first arrives (replacing fallback origin)
  useEffect(() => {
    if (gps.coords && !hasFetchedForGpsRef.current && target) {
      hasFetchedForGpsRef.current = true;
      requestRoutes(gps.coords);
    }
  }, [gps.coords, target, requestRoutes]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const center: [number, number] = target
      ? [target.coords.latitude, target.coords.longitude]
      : [BATTAMBANG_CENTER.latitude, BATTAMBANG_CENTER.longitude];

    const map = L.map(mapContainerRef.current, {
      center,
      zoom: 13,
      zoomControl: false,
    });

    createOfflineAwareTileLayer().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    markerLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    map.on('dragstart', () => setFollowUser(false));

    return () => {
      map.remove();
      mapRef.current = null;
      routeLayerRef.current = null;
      markerLayerRef.current = null;
      userMarkerRef.current = null;
      accuracyCircleRef.current = null;
    };
  }, [target?.coords.latitude]);

  // Render Start & Destination Markers + Primary & Alternative Route Polylines
  useEffect(() => {
    const rLayer = routeLayerRef.current;
    const mLayer = markerLayerRef.current;
    const map = mapRef.current;
    if (!rLayer || !mLayer || !map || !target) return;

    rLayer.clearLayers();
    mLayer.clearLayers();

    // Draw alternative routes first (clickable to select)
    routes.forEach((rt, idx) => {
      if (idx === selectedRouteIdx) return;
      const altPoly = L.polyline(rt.coordinates, {
        color: '#94A3B8',
        weight: 5,
        opacity: 0.75,
        dashArray: '6, 8',
      }).addTo(rLayer);
      altPoly.on('click', () => setSelectedRouteIdx(idx));
    });

    // Draw selected primary route on top
    if (activeRoute && activeRoute.coordinates.length >= 2) {
      const mainPoly = L.polyline(activeRoute.coordinates, {
        color: '#054722',
        weight: 6,
        opacity: 0.95,
      }).addTo(rLayer);
      if (!navigating) {
        map.fitBounds(mainPoly.getBounds(), { padding: [55, 55] });
      }
    }

    // Start marker label (when previewing or using fallback)
    const startIcon = L.divIcon({
      className: 'tdl-pin-wrapper',
      html: `<div style="background:#ffffff;color:#054722;border:2px solid #054722;border-radius:9999px;padding:2px 8px;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.2);transform:translate(-50%,-100%);">${
        usingFallbackOrigin
          ? lang === 'km'
            ? 'ក្រុងបាត់ដំបង'
            : 'Battambang'
          : lang === 'km'
          ? 'ចំណុចចាប់ផ្តើម'
          : 'Start'
      }</div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    if (!navigating) {
      L.marker([effectiveOrigin.latitude, effectiveOrigin.longitude], { icon: startIcon }).addTo(
        mLayer
      );
    }

    // Destination marker with label
    const destName = (lang === 'km' ? target.nameKm : target.nameEn).slice(0, 22).replace(/</g, '&lt;');
    const destIcon = L.divIcon({
      className: 'tdl-pin-wrapper',
      html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
        <div style="background:#054722;color:#F5C400;border:2px solid #fff;border-radius:9999px;width:36px;height:36px;display:flex;align-items:center;justify-content:center;font-size:16px;font-weight:900;box-shadow:0 4px 12px rgba(0,0,0,0.3);">★</div>
        <div style="margin-top:2px;background:#022B13;color:#fff;padding:2px 8px;border-radius:9999px;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.25);">${destName}</div>
      </div>`,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });
    L.marker([target.coords.latitude, target.coords.longitude], { icon: destIcon }).addTo(mLayer);
  }, [routes, selectedRouteIdx, activeRoute, target, navigating, lang, usingFallbackOrigin]);

  // Update Live GPS Vehicle Marker (rotated to heading when available) & Off-Route Recalculation
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !gps.coords) return;

    const latlng: [number, number] = [gps.coords.latitude, gps.coords.longitude];
    const heading = gps.headingDeg ?? 0;
    const emoji = VEHICLE_META[vehicle].emoji;

    const vehicleIcon = L.divIcon({
      className: 'tdl-vehicle-marker',
      html: `<div style="position:relative;width:40px;height:40px;display:flex;align-items:center;justify-content:center;">
        <div style="position:absolute;inset:0;transform:rotate(${heading}deg);display:flex;align-items:flex-start;justify-content:center;">
          <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-bottom:10px solid #0EA5E9;margin-top:-6px;"></div>
        </div>
        <div style="width:34px;height:34px;border-radius:9999px;background:#054722;border:3px solid #F5C400;display:flex;align-items:center;justify-content:center;font-size:16px;box-shadow:0 4px 12px rgba(0,0,0,0.35);">${emoji}</div>
      </div>`,
      iconSize: [40, 40],
      iconAnchor: [20, 20],
    });

    if (!userMarkerRef.current) {
      userMarkerRef.current = L.marker(latlng, { icon: vehicleIcon, zIndexOffset: 1000 }).addTo(map);
    } else {
      userMarkerRef.current.setLatLng(latlng);
      userMarkerRef.current.setIcon(vehicleIcon);
    }

    if (gps.accuracyMeters != null) {
      if (!accuracyCircleRef.current) {
        accuracyCircleRef.current = L.circle(latlng, {
          radius: Math.min(gps.accuracyMeters, 200),
          color: '#0EA5E9',
          fillColor: '#38BDF8',
          fillOpacity: 0.14,
          weight: 1.5,
        }).addTo(map);
      } else {
        accuracyCircleRef.current.setLatLng(latlng);
        accuracyCircleRef.current.setRadius(Math.min(gps.accuracyMeters, 200));
      }
    }

    if (navigating && followUser) {
      map.setView(latlng, Math.max(map.getZoom(), 16), { animate: true });
    }

    // Automatic Off-Route Recalculation (> 60m away from active route, throttled every 12s)
    if (navigating && activeRoute && activeRoute.coordinates.length >= 2) {
      const { minDistanceKm } = distanceFromRouteKm(gps.coords, activeRoute.coordinates);
      const now = Date.now();
      if (minDistanceKm > 0.06 && now - lastRerouteAtRef.current > 12_000) {
        lastRerouteAtRef.current = now;
        showToast(
          lang === 'km' ? 'អ្នកបានចេញពីផ្លូវ — កំពុងគណនាផ្លូវថ្មី...' : 'Off route — recalculating...'
        );
        requestRoutes(gps.coords, true);
      }
    }
  }, [
    gps.coords,
    gps.headingDeg,
    gps.accuracyMeters,
    vehicle,
    navigating,
    followUser,
    activeRoute,
    lang,
    requestRoutes,
    showToast,
  ]);

  // Live Navigation Telemetry: remaining distance, ETA, and next upcoming turn step
  const navProgress = useMemo(() => {
    if (!activeRoute) return null;
    if (!gps.coords) {
      return {
        remainingKm: activeRoute.distanceKm,
        remainingSeconds: activeRoute.durationSeconds,
        nextStep: activeRoute.steps[1] || activeRoute.steps[0] || null,
        distanceToTurnKm: activeRoute.steps[0] ? activeRoute.steps[0].distanceMeters / 1000 : null,
      };
    }

    const { closestIndex } = distanceFromRouteKm(gps.coords, activeRoute.coordinates);
    const remainingKm = computeRemainingRouteKm(activeRoute.coordinates, closestIndex);
    const ratio =
      activeRoute.distanceKm > 0 ? Math.min(1, remainingKm / activeRoute.distanceKm) : 1;
    const remainingSeconds = Math.max(30, Math.round(activeRoute.durationSeconds * ratio));

    // Find next upcoming turn step ahead of user
    let nextStep = activeRoute.steps[activeRoute.steps.length - 1] || null;
    let distanceToTurnKm: number | null = null;
    for (let i = 1; i < activeRoute.steps.length; i++) {
      const st = activeRoute.steps[i];
      const d = haversineDistanceKm(gps.coords, {
        latitude: st.location[0],
        longitude: st.location[1],
      });
      if (d > 0.025 || i === activeRoute.steps.length - 1) {
        nextStep = st;
        distanceToTurnKm = d;
        break;
      }
    }

    return { remainingKm, remainingSeconds, nextStep, distanceToTurnKm };
  }, [activeRoute, gps.coords]);

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await rootRef.current?.requestFullscreen?.().catch(() => {});
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen?.().catch(() => {});
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  if (!target) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F5] p-6 text-center">
        <AlertTriangle className="h-10 w-10 text-amber-600" />
        <h1 className="mt-3 text-lg font-extrabold text-[#111E16]">
          {lang === 'km' ? 'មិនមានកូអរដោណេគោលដៅទេ' : 'Destination coordinates unavailable'}
        </h1>
        <Link
          to="/explore"
          className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-[#054722] px-5 text-xs font-bold text-white"
        >
          {lang === 'km' ? 'ត្រឡប់ទៅស្វែងរក' : 'Back to Explore'}
        </Link>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#FAF9F5]">
      {/* Map Canvas */}
      <div ref={mapContainerRef} className="h-full w-full flex-1" />

      {/* TOP OVERLAY: Next-Turn Banner (in Navigation Mode) OR Header + Floating Vehicle Selector */}
      <div className="pointer-events-none absolute inset-x-3 top-3 z-[450] space-y-2">
        {navigating && navProgress?.nextStep ? (
          <div className="pointer-events-auto mx-auto max-w-xl rounded-3xl bg-[#054722] p-4 text-white shadow-2xl ring-2 ring-[#F5C400]/50">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#F5C400] text-[#022B13]">
                <ManeuverIcon type={navProgress.nextStep.maneuverType} className="h-7 w-7" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-lg font-extrabold leading-tight text-[#F5C400]">
                  {navProgress.distanceToTurnKm != null
                    ? formatDistance(navProgress.distanceToTurnKm, lang)
                    : formatDistance(navProgress.nextStep.distanceMeters / 1000, lang)}
                </div>
                <div className="mt-0.5 text-sm font-bold leading-snug text-white">
                  {lang === 'km'
                    ? navProgress.nextStep.instructionKm
                    : navProgress.nextStep.instructionEn}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowStepsDrawer((v) => !v)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white"
                aria-label="Toggle turn list"
              >
                {showStepsDrawer ? <ChevronUp className="h-5 w-5" /> : <List className="h-5 w-5" />}
              </button>
            </div>
          </div>
        ) : (
          <div className="pointer-events-auto mx-auto max-w-xl space-y-2">
            {/* Top Header Row */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#054722] shadow-md ring-1 ring-[#E6E0D0]"
                aria-label="Back"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>

              <div className="min-w-0 flex-1 rounded-xl bg-white px-3 py-2 shadow-md ring-1 ring-[#E6E0D0]">
                <div className="truncate text-xs font-extrabold text-[#111E16]">
                  {lang === 'km' ? target.nameKm : target.nameEn}
                </div>
                <div className="flex items-center gap-1.5 text-[10px] font-semibold text-[#6C8073]">
                  {isOnline ? (
                    <Wifi className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <WifiOff className="h-3 w-3 text-amber-600" />
                  )}
                  <span className="truncate">
                    {usingFallbackOrigin
                      ? lang === 'km'
                        ? 'ចាប់ផ្តើម៖ ក្រុងបាត់ដំបង (កំពុងរក GPS)'
                        : 'From: Battambang Center (locating GPS)'
                      : lang === 'km'
                      ? 'ចាប់ផ្តើម៖ ទីតាំង GPS របស់អ្នក'
                      : 'From: Your Live GPS Position'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={toggleFullscreen}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#054722] shadow-md ring-1 ring-[#E6E0D0]"
                aria-label="Toggle fullscreen"
              >
                {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
              </button>
            </div>

            {/* Floating Transportation Selector */}
            <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-white/95 p-1.5 shadow-md ring-1 ring-[#E6E0D0] backdrop-blur">
              {VEHICLES.map((v) => {
                const active = vehicle === v;
                return (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVehicle(v)}
                    className={`flex min-h-[38px] items-center justify-center gap-1 rounded-xl px-1.5 text-[11px] font-extrabold transition ${
                      active
                        ? 'bg-[#054722] text-white shadow-sm'
                        : 'text-[#43564A] hover:bg-[#FAF9F5]'
                    }`}
                  >
                    <span className="text-sm">{VEHICLE_META[v].emoji}</span>
                    <span className="truncate">
                      {lang === 'km' ? VEHICLE_META[v].labelKm : VEHICLE_META[v].labelEn}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* GPS Permission / Signal Warning */}
        {gps.error && (
          <div className="pointer-events-auto mx-auto max-w-xl rounded-2xl bg-amber-50 px-3.5 py-2 text-[11px] font-bold text-amber-950 shadow-md ring-1 ring-amber-300">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                {gps.error === 'PERMISSION_DENIED'
                  ? lang === 'km'
                    ? 'សិទ្ធិ GPS ត្រូវបានបដិសេធ — កំពុងបង្ហាញផ្លូវគំរូពីក្រុងបាត់ដំបង។'
                    : 'GPS permission denied — previewing route from Battambang Center.'
                  : lang === 'km'
                  ? 'សញ្ញា GPS ខ្សោយ — កំពុងព្យាយាមភ្ជាប់ឡើងវិញ...'
                  : 'Weak GPS signal — retrying...'}
              </span>
              <button
                type="button"
                onClick={gps.startTracking}
                className="shrink-0 rounded-lg bg-[#054722] px-2.5 py-1 text-[10px] text-white"
              >
                {lang === 'km' ? 'សាកល្បង' : 'Retry'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Right-Side Map Controls (Zoom +, Zoom -, GPS Recenter, Fullscreen during nav) */}
      <div className="pointer-events-auto absolute right-3 top-1/2 z-[440] flex -translate-y-1/2 flex-col gap-2">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          aria-label="Zoom in"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#054722] shadow-md ring-1 ring-[#E6E0D0]"
        >
          <Plus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          aria-label="Zoom out"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#054722] shadow-md ring-1 ring-[#E6E0D0]"
        >
          <Minus className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => {
            setFollowUser(true);
            gps.startTracking();
            if (gps.coords && mapRef.current) {
              mapRef.current.flyTo([gps.coords.latitude, gps.coords.longitude], 16, {
                duration: 0.5,
              });
            }
          }}
          aria-label="Recenter GPS"
          className={`flex h-10 w-10 items-center justify-center rounded-xl shadow-md ring-1 ring-[#E6E0D0] ${
            followUser ? 'bg-[#054722] text-[#F5C400]' : 'bg-white text-[#054722]'
          }`}
        >
          <Crosshair className="h-4 w-4" />
        </button>
      </div>

      {/* Turn-by-Turn Steps Drawer */}
      {showStepsDrawer && activeRoute && (
        <div className="pointer-events-auto absolute inset-x-3 bottom-48 top-28 z-[460] mx-auto max-w-xl overflow-y-auto rounded-3xl bg-white p-4 shadow-2xl ring-1 ring-[#E6E0D0]">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#111E16]">
              {lang === 'km' ? 'ការណែនាំផ្លូវតាមដំណាក់កាល' : 'Turn-by-Turn Directions'} (
              {activeRoute.steps.length})
            </h2>
            <button
              type="button"
              onClick={() => setShowStepsDrawer(false)}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF9F5]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <ol className="divide-y divide-[#E6E0D0]">
            {activeRoute.steps.map((step) => (
              <li key={step.id} className="flex items-start gap-3 py-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#E5F3EA] text-[#054722]">
                  <ManeuverIcon type={step.maneuverType} className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-[#111E16]">
                    {lang === 'km' ? step.instructionKm : step.instructionEn}
                  </div>
                  {step.distanceMeters > 0 && (
                    <div className="text-[11px] text-[#6C8073]">
                      {formatDistance(step.distanceMeters / 1000, lang)}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}

      {/* BOTTOM ROUTE & NAVIGATION PANEL */}
      <div className="pointer-events-auto absolute inset-x-3 bottom-3 z-[450] mx-auto max-w-xl rounded-3xl bg-white p-4 shadow-2xl ring-1 ring-[#E6E0D0]">
        {routeStatus === 'loading' ? (
          <div className="flex items-center justify-center gap-2 py-4 text-xs font-bold text-[#054722]">
            <RefreshCw className="h-4 w-4 animate-spin" />
            <span>
              {lang === 'km'
                ? `កំពុងគណនាផ្លូវសម្រាប់ ${VEHICLE_META[vehicle].labelKm}...`
                : `Calculating ${VEHICLE_META[vehicle].labelEn.toLowerCase()} route...`}
            </span>
          </div>
        ) : routeStatus === 'offline-no-data' ? (
          <div className="space-y-3">
            <div className="flex items-start gap-2.5 rounded-2xl bg-amber-50 p-3 text-xs font-semibold text-amber-950 ring-1 ring-amber-200">
              <CloudOff className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <span>
                {lang === 'km'
                  ? 'អ្នកកំពុងអហ្វឡាញ ហើយមិនទាន់បានទាញយកទិន្នន័យផ្លូវថ្នល់សម្រាប់តំបន់នេះទេ។ សូមភ្ជាប់អ៊ីនធឺណិត ឬទាញយកផ្លូវថ្នល់នៅ Offline Center។'
                  : 'You are offline and road-network data for this area is not downloaded. Connect to the internet or download province roads in Offline Center.'}
              </span>
            </div>
            <Link
              to="/offline"
              className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#054722] text-xs font-bold text-white"
            >
              <Download className="h-4 w-4 text-[#F5C400]" />
              <span>{lang === 'km' ? 'ទៅកាន់ Offline Center' : 'Open Offline Center'}</span>
            </Link>
          </div>
        ) : routeStatus === 'error' || !activeRoute ? (
          <div className="space-y-3 text-center">
            <p className="text-xs font-bold text-rose-700">
              {lang === 'km'
                ? 'មិនអាចគណនាផ្លូវបានទេ។ សូមពិនិត្យអ៊ីនធឺណិត ឬសាកល្បងម្តងទៀត។'
                : 'Unable to calculate a route right now. Check connection and retry.'}
            </p>
            <button
              type="button"
              onClick={() => requestRoutes(effectiveOrigin)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#054722] px-4 text-xs font-bold text-white"
            >
              <RefreshCw className="h-4 w-4" />
              {lang === 'km' ? 'គណនាឡើងវិញ' : 'Recalculate'}
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Summary Metrics */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-xl font-extrabold text-[#054722]">
                    {formatDuration(
                      navigating && navProgress
                        ? navProgress.remainingSeconds
                        : activeRoute.durationSeconds,
                      lang
                    )}
                  </span>
                  <span className="text-sm font-bold text-[#43564A]">
                    (
                    {formatDistance(
                      navigating && navProgress
                        ? navProgress.remainingKm
                        : activeRoute.distanceKm,
                      lang
                    )}
                    )
                  </span>
                </div>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#6C8073]">
                  <span>
                    {lang === 'km' ? 'ដល់ប្រហែល' : 'ETA'}{' '}
                    <strong className="text-[#111E16]">
                      {formatEtaTime(
                        navigating && navProgress
                          ? navProgress.remainingSeconds
                          : activeRoute.durationSeconds
                      )}
                    </strong>
                  </span>
                  <span>•</span>
                  <span>
                    {activeRoute.source === 'offline-graph'
                      ? lang === 'km'
                        ? 'ផ្លូវអហ្វឡាញ'
                        : 'Offline Graph'
                      : activeRoute.profileNote === 'motorcycle-car-network'
                      ? lang === 'km'
                        ? 'ផ្លូវម៉ូតូ (បណ្តាញផ្លូវយានយន្ត)'
                        : 'Moto (motor road network)'
                      : activeRoute.summary}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {!navigating && (
                  <button
                    type="button"
                    onClick={() => setShowStepsDrawer((v) => !v)}
                    className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#FAF9F5] px-2.5 text-[11px] font-bold text-[#054722] ring-1 ring-[#E6E0D0]"
                  >
                    <List className="h-3.5 w-3.5" />
                    <span>{lang === 'km' ? 'ជំហាន' : 'Steps'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => requestRoutes(effectiveOrigin)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FAF9F5] text-[#054722] ring-1 ring-[#E6E0D0]"
                  title={lang === 'km' ? 'គណនាផ្លូវឡើងវិញ' : 'Recalculate route'}
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Alternative Routes & Avoid Unsuitable Roads (Pre-Navigation) */}
            {!navigating && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                {routes.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {routes.map((rt, idx) => (
                      <button
                        key={rt.id}
                        type="button"
                        onClick={() => setSelectedRouteIdx(idx)}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 transition ${
                          idx === selectedRouteIdx
                            ? 'bg-[#054722] text-white ring-[#054722]'
                            : 'bg-[#FAF9F5] text-[#43564A] ring-[#E6E0D0]'
                        }`}
                      >
                        {lang === 'km' ? `ផ្លូវ ${idx + 1}` : `Route ${idx + 1}`}:{' '}
                        {formatDistance(rt.distanceKm, lang)}
                      </button>
                    ))}
                  </div>
                )}

                {(vehicle === 'car' || vehicle === 'motorcycle') && isOnline && (
                  <button
                    type="button"
                    onClick={() => setAvoidUnsuitable((v) => !v)}
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 transition ${
                      avoidUnsuitable
                        ? 'bg-[#FEF6D6] text-[#054722] ring-[#C5930B]'
                        : 'bg-[#FAF9F5] text-[#6C8073] ring-[#E6E0D0]'
                    }`}
                  >
                    <ShieldAlert className="h-3 w-3" />
                    <span>
                      {vehicle === 'motorcycle'
                        ? lang === 'km'
                          ? 'ជៀសវាងផ្លូវល្បឿនលឿន'
                          : 'Avoid motorways'
                        : lang === 'km'
                        ? 'ជៀសវាងសាឡាង'
                        : 'Avoid ferries'}
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Quick Vehicle Switcher during Active Navigation */}
            {navigating && (
              <div className="grid grid-cols-4 gap-1.5">
                {VEHICLES.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVehicle(v)}
                    className={`flex h-9 items-center justify-center gap-1 rounded-xl text-[11px] font-bold ring-1 ${
                      vehicle === v
                        ? 'bg-[#E5F3EA] text-[#054722] ring-[#054722]'
                        : 'bg-[#FAF9F5] text-[#43564A] ring-[#E6E0D0]'
                    }`}
                  >
                    <span>{VEHICLE_META[v].emoji}</span>
                    <span className="hidden sm:inline">
                      {lang === 'km' ? VEHICLE_META[v].labelKm : VEHICLE_META[v].labelEn}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {/* Primary Start / Exit Navigation Controls */}
            {navigating ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNavigating(false);
                    setShowStepsDrawer(false);
                  }}
                  className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-rose-600 text-xs font-extrabold text-white shadow-sm transition hover:bg-rose-700"
                >
                  <X className="h-4 w-4" />
                  <span>{lang === 'km' ? 'ចាកចេញពីការនាំផ្លូវ' : 'Exit Navigation'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowStepsDrawer((v) => !v)}
                  className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-[#FAF9F5] text-xs font-extrabold text-[#054722] ring-1 ring-[#E6E0D0]"
                >
                  <ChevronDown className="h-4 w-4" />
                  <span>{lang === 'km' ? 'មើលជំហានទាំងអស់' : 'All Steps'}</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setNavigating(true);
                    setFollowUser(true);
                    gps.startTracking();
                    if (gps.coords && mapRef.current) {
                      mapRef.current.flyTo([gps.coords.latitude, gps.coords.longitude], 16, {
                        duration: 0.6,
                      });
                    }
                  }}
                  className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#054722] px-4 text-sm font-extrabold text-white shadow-md transition hover:bg-[#0A5E2E]"
                >
                  <Navigation className="h-4.5 w-4.5 text-[#F5C400]" />
                  <span>{lang === 'km' ? 'ចាប់ផ្តើមនាំផ្លូវ' : 'START NAVIGATION'}</span>
                </button>

                {isOnline && (
                  <a
                    href={getGoogleMapsDirectionsUrl(target.coords, gps.coords)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex min-h-[48px] shrink-0 items-center justify-center gap-1 rounded-2xl bg-[#F5C400] px-3 text-xs font-extrabold text-[#022B13]"
                    title="Open in Google Maps"
                  >
                    <span>G-Maps</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
