import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet.markercluster';
import {
  ArrowLeft,
  ChevronRight,
  CloudOff,
  Compass,
  Crosshair,
  Layers,
  List,
  Map as MapIcon,
  MapPin,
  Navigation,
  Search,
  Star,
  Utensils,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { DestinationCard } from '../components/ui/DestinationCard';
import { getOptimizedImageUrl } from '../lib/cloudinary';
import {
  BATTAMBANG_CENTER,
  formatDistance,
  getGoogleMapsDirectionsUrl,
  haversineDistanceKm,
} from '../lib/geo';
import { pickLocalized, t } from '../lib/i18n';
import { createOfflineAwareTileLayer } from '../lib/offlineMaps';
import type { Destination, GeoCoordinates, ServiceItem } from '../types';

export const MapPage: React.FC = () => {
  const { lang, destinations, subLocations, categories, services, districts, showToast } = useApp();

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const clusterGroupRef = useRef<L.MarkerClusterGroup | null>(null);
  const subLayerRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [showServices, setShowServices] = useState(false);
  const [layerMode, setLayerMode] = useState<'standard' | 'satellite'>('standard');
  const [mobileListOpen, setMobileListOpen] = useState(false);
  const [selectedDest, setSelectedDest] = useState<Destination | null>(null);
  const [selectedService, setSelectedService] = useState<ServiceItem | null>(null);
  const [userLocation, setUserLocation] = useState<GeoCoordinates | null>(null);
  const [sheetExpanded, setSheetExpanded] = useState(false);

  const filteredDestinations = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = destinations.filter((d) => {
      if (selectedCategory !== 'all' && d.categoryId !== selectedCategory) return false;
      if (!q) return true;
      return [d.name.km, d.name.en, ...(d.altNames || []), d.description.en]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
    if (userLocation) {
      return [...list].sort(
        (a, b) =>
          haversineDistanceKm(userLocation, a.location) -
          haversineDistanceKm(userLocation, b.location)
      );
    }
    return list;
  }, [destinations, selectedCategory, search, userLocation]);

  const activeSubLocations = useMemo(() => {
    if (!selectedDest) return [];
    return subLocations.filter((s) => s.destinationId === selectedDest.id);
  }, [subLocations, selectedDest]);

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [BATTAMBANG_CENTER.latitude, BATTAMBANG_CENTER.longitude],
      zoom: 11,
      zoomControl: false,
    });

    L.control.zoom({ position: 'bottomright' }).addTo(map);

    const standardTiles = createOfflineAwareTileLayer().addTo(map);

    const clusterGroup = (L as unknown as { markerClusterGroup: (opts?: Record<string, unknown>) => L.MarkerClusterGroup }).markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 48,
    });
    map.addLayer(clusterGroup);

    const subLayer = L.layerGroup().addTo(map);

    tileLayerRef.current = standardTiles;
    clusterGroupRef.current = clusterGroup;
    subLayerRef.current = subLayer;
    mapRef.current = map;

    map.on('click', () => {
      setSelectedDest(null);
      setSelectedService(null);
      setSheetExpanded(false);
    });

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      clusterGroupRef.current = null;
      subLayerRef.current = null;
    };
  }, []);

  // Switch Standard (offline-aware) vs Satellite Tile Layer
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    if (layerMode === 'satellite') {
      tileLayerRef.current = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
          maxZoom: 19,
        }
      ).addTo(map);
    } else {
      tileLayerRef.current = createOfflineAwareTileLayer().addTo(map);
    }
  }, [layerMode]);

  // Render Destination & Optional Service Markers
  useEffect(() => {
    const clusterGroup = clusterGroupRef.current;
    if (!clusterGroup) return;
    clusterGroup.clearLayers();

    filteredDestinations.forEach((dest) => {
      const cat = categories.find((c) => c.id === dest.categoryId);
      const color = cat?.color || '#054722';
      const isSelected = selectedDest?.id === dest.id;

      const icon = L.divIcon({
        className: 'tdl-pin-wrapper',
        html: `<div class="tdl-pin ${isSelected ? 'selected' : ''}" style="width:36px;height:36px;background:${color};color:#fff;font-size:13px;font-weight:800;">★</div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });

      const marker = L.marker([dest.location.latitude, dest.location.longitude], { icon });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        setSelectedService(null);
        setSelectedDest(dest);
        setSheetExpanded(false);
        mapRef.current?.flyTo([dest.location.latitude, dest.location.longitude], 14, {
          duration: 0.6,
        });
      });
      clusterGroup.addLayer(marker);
    });

    if (showServices) {
      services.forEach((svc) => {
        const bg = svc.type === 'food' ? '#D97706' : svc.type === 'stay' ? '#2563EB' : '#4B5563';
        const icon = L.divIcon({
          className: 'tdl-pin-wrapper',
          html: `<div class="tdl-pin" style="width:28px;height:28px;background:${bg};color:#fff;font-size:11px;font-weight:700;">${
            svc.type === 'food' ? '🍽' : svc.type === 'stay' ? '🛏' : 'P'
          }</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });
        const m = L.marker([svc.location.latitude, svc.location.longitude], { icon });
        m.on('click', (e) => {
          L.DomEvent.stopPropagation(e);
          setSelectedDest(null);
          setSelectedService(svc);
          mapRef.current?.flyTo([svc.location.latitude, svc.location.longitude], 15, {
            duration: 0.5,
          });
        });
        clusterGroup.addLayer(m);
      });
    }
  }, [filteredDestinations, categories, selectedDest, showServices, services]);

  // Render Sub-Location Pins when a main destination is selected
  useEffect(() => {
    const subLayer = subLayerRef.current;
    if (!subLayer) return;
    subLayer.clearLayers();
    if (!selectedDest) return;

    activeSubLocations.forEach((sub, idx) => {
      const icon = L.divIcon({
        className: 'tdl-pin-wrapper',
        html: `<div class="tdl-subpin" style="width:26px;height:26px;">${idx + 1}</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });
      L.marker([sub.location.latitude, sub.location.longitude], { icon })
        .bindPopup(
          `<div style="min-width:160px"><strong>${pickLocalized(sub.name, lang)}</strong><br/><span style="font-size:11px;color:#43564A">${pickLocalized(sub.description, lang).slice(0, 90)}</span></div>`
        )
        .addTo(subLayer);
    });
  }, [selectedDest, activeSubLocations, lang]);

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      showToast(lang === 'km' ? 'ឧបករណ៍នេះមិនគាំទ្រ GPS ទេ' : 'Geolocation is not supported');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: GeoCoordinates = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        };
        setUserLocation(coords);
        if (mapRef.current) {
          if (userMarkerRef.current) mapRef.current.removeLayer(userMarkerRef.current);
          const uIcon = L.divIcon({
            className: 'tdl-pin-wrapper',
            html: `<div class="user-loc-pulse relative h-4 w-4 rounded-full border-2 border-white bg-sky-500 shadow"></div>`,
            iconSize: [16, 16],
            iconAnchor: [8, 8],
          });
          userMarkerRef.current = L.marker([coords.latitude, coords.longitude], { icon: uIcon }).addTo(
            mapRef.current
          );
          mapRef.current.flyTo([coords.latitude, coords.longitude], 13, { duration: 0.7 });
        }
        showToast(lang === 'km' ? 'បានរកឃើញទីតាំងរបស់អ្នក!' : 'Location found — sorted by nearest');
      },
      () => {
        showToast(
          lang === 'km'
            ? 'មិនអាចចូលប្រើទីតាំងបានទេ សូមអនុញ្ញាត GPS'
            : 'Location permission denied'
        );
      }
    );
  };

  const focusDestination = (dest: Destination) => {
    setSelectedService(null);
    setSelectedDest(dest);
    setMobileListOpen(false);
    mapRef.current?.flyTo([dest.location.latitude, dest.location.longitude], 14, { duration: 0.6 });
  };

  return (
    <AppShell hideFooter fullBleed>
      <div className="relative flex h-[calc(100dvh-66px)] w-full overflow-hidden lg:h-screen">
        {/* Desktop Sidebar (~28% width) */}
        <aside className="hidden h-full w-[360px] shrink-0 flex-col border-r border-[#E6E0D0] bg-[#FAF9F5] lg:flex xl:w-[400px]">
          <div className="border-b border-[#E6E0D0] bg-white p-4">
            <div className="mb-3 flex items-center justify-between">
              <Link to="/" className="inline-flex items-center gap-2 text-sm font-extrabold text-[#054722]">
                <ArrowLeft className="h-4 w-4" />
                <span>{t('appName', lang)}</span>
              </Link>
              <span className="rounded-full bg-[#E5F3EA] px-2.5 py-0.5 text-xs font-bold text-[#054722]">
                {filteredDestinations.length} {lang === 'km' ? 'ទីតាំង' : 'pins'}
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C8073]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('searchPlaceholder', lang)}
                className="h-11 w-full rounded-xl bg-[#FAF9F5] pl-9 pr-3 text-sm ring-1 ring-[#E6E0D0] focus:outline-none focus:ring-2 focus:ring-[#054722]"
              />
            </div>

            <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${
                  selectedCategory === 'all'
                    ? 'bg-[#054722] text-white'
                    : 'bg-[#FAF9F5] text-[#43564A] ring-1 ring-[#E6E0D0]'
                }`}
              >
                {t('allCategories', lang)}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold ${
                    selectedCategory === cat.id
                      ? 'bg-[#054722] text-white'
                      : 'bg-[#FAF9F5] text-[#43564A] ring-1 ring-[#E6E0D0]'
                  }`}
                >
                  {pickLocalized(cat.name, lang)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
            {filteredDestinations.map((dest) => {
              const distKm = userLocation
                ? haversineDistanceKm(userLocation, dest.location)
                : null;
              const active = selectedDest?.id === dest.id;
              return (
                <button
                  key={dest.id}
                  type="button"
                  onClick={() => focusDestination(dest)}
                  className={`flex w-full gap-3 rounded-2xl bg-white p-2.5 text-left shadow-sm ring-1 transition ${
                    active ? 'ring-2 ring-[#054722]' : 'ring-[#E6E0D0] hover:ring-[#054722]/50'
                  }`}
                >
                  <img
                    src={getOptimizedImageUrl(dest.coverImage, { width: 220 })}
                    alt={pickLocalized(dest.name, lang)}
                    className="h-20 w-20 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-extrabold text-[#111E16]">
                      {pickLocalized(dest.name, lang)}
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-[#6C8073]">
                      <span className="inline-flex items-center gap-0.5 font-bold text-[#111E16]">
                        <Star className="h-3.5 w-3.5 fill-[#F5C400] text-[#F5C400]" />
                        {dest.rating.average.toFixed(1)}
                      </span>
                      {distKm != null && (
                        <span className="font-semibold text-[#054722]">
                          • {formatDistance(distKm, lang)}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-[#6C8073]">
                      {pickLocalized(dest.description, lang)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Map Canvas (~72% Desktop / 100% Mobile) */}
        <div className="relative flex-1">
          <div ref={mapContainerRef} className="h-full w-full" />

          {/* Mobile Floating Top Search & Category Pills */}
          <div className="safe-top pointer-events-none absolute inset-x-3 top-3 z-[400] space-y-2 lg:hidden">
            <div className="pointer-events-auto flex items-center gap-2">
              <Link
                to="/"
                aria-label="Home"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#054722] shadow-md ring-1 ring-[#E6E0D0]"
              >
                <ArrowLeft className="h-5 w-5" />
              </Link>
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C8073]" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t('searchPlaceholder', lang)}
                  className="h-11 w-full rounded-xl bg-white pl-9 pr-3 text-sm shadow-md ring-1 ring-[#E6E0D0] focus:outline-none focus:ring-2 focus:ring-[#054722]"
                />
              </div>
              <button
                type="button"
                onClick={() => setMobileListOpen((v) => !v)}
                className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl bg-[#054722] px-3 text-xs font-bold text-white shadow-md"
              >
                {mobileListOpen ? <MapIcon className="h-4 w-4" /> : <List className="h-4 w-4" />}
                <span>{mobileListOpen ? t('mapView', lang) : t('listView', lang)}</span>
              </button>
            </div>

            <div className="no-scrollbar pointer-events-auto flex gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`min-h-[36px] shrink-0 rounded-full px-3.5 text-xs font-bold shadow ${
                  selectedCategory === 'all'
                    ? 'bg-[#054722] text-white'
                    : 'bg-white/95 text-[#111E16]'
                }`}
              >
                {t('allCategories', lang)}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`min-h-[36px] shrink-0 rounded-full px-3.5 text-xs font-bold shadow ${
                    selectedCategory === cat.id
                      ? 'bg-[#054722] text-white'
                      : 'bg-white/95 text-[#111E16]'
                  }`}
                >
                  {pickLocalized(cat.name, lang)}
                </button>
              ))}
            </div>
          </div>

          {/* Floating Map Controls (GPS, Layer Toggle, Food & Stays Toggle) */}
          <div className="absolute right-3 top-32 z-[400] flex flex-col gap-2 lg:top-4">
            <button
              type="button"
              onClick={handleLocateMe}
              title={t('nearMe', lang)}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#054722] shadow-md ring-1 ring-[#E6E0D0] transition hover:bg-[#E5F3EA]"
            >
              <Crosshair className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() =>
                setLayerMode((m) => (m === 'standard' ? 'satellite' : 'standard'))
              }
              title={layerMode === 'standard' ? t('satelliteLayer', lang) : t('standardLayer', lang)}
              className={`flex h-11 w-11 items-center justify-center rounded-xl shadow-md ring-1 ring-[#E6E0D0] transition ${
                layerMode === 'satellite'
                  ? 'bg-[#054722] text-[#F5C400]'
                  : 'bg-white text-[#054722]'
              }`}
            >
              <Layers className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => setShowServices((s) => !s)}
              title={t('localFoodStays', lang)}
              className={`flex h-11 w-11 items-center justify-center rounded-xl shadow-md ring-1 ring-[#E6E0D0] transition ${
                showServices ? 'bg-[#F5C400] text-[#022B13]' : 'bg-white text-[#054722]'
              }`}
            >
              <Utensils className="h-5 w-5" />
            </button>
            <Link
              to="/offline"
              title={lang === 'km' ? 'មជ្ឈមណ្ឌលអហ្វឡាញ' : 'Offline Center'}
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-[#054722] shadow-md ring-1 ring-[#E6E0D0] transition hover:bg-[#E5F3EA]"
            >
              <CloudOff className="h-5 w-5" />
            </Link>
          </div>

          {/* Draggable / Expandable Selected Destination Bottom Sheet */}
          {selectedDest && !mobileListOpen && (
            <div className="absolute inset-x-3 bottom-3 z-[450] mx-auto max-w-xl rounded-3xl bg-white p-4 shadow-2xl ring-1 ring-[#E6E0D0] lg:left-4 lg:right-auto lg:w-[420px]">
              <button
                type="button"
                onClick={() => setSheetExpanded((e) => !e)}
                aria-label="Toggle details height"
                className="mx-auto mb-2.5 block h-1.5 w-12 rounded-full bg-[#D7D2C5]"
              />

              <div className="flex gap-3.5">
                <img
                  src={getOptimizedImageUrl(selectedDest.coverImage, { width: 280 })}
                  alt={pickLocalized(selectedDest.name, lang)}
                  className="h-24 w-24 shrink-0 rounded-2xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="line-clamp-1 text-base font-extrabold text-[#111E16]">
                      {pickLocalized(selectedDest.name, lang)}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSelectedDest(null)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FAF9F5] text-[#6C8073]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#6C8073]">
                    <span className="inline-flex items-center gap-0.5 font-bold text-[#111E16]">
                      <Star className="h-3.5 w-3.5 fill-[#F5C400] text-[#F5C400]" />
                      {selectedDest.rating.average.toFixed(1)} ({selectedDest.rating.count})
                    </span>
                    {districts.find((d) => d.id === selectedDest.districtId) && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-[#054722]" />
                        {pickLocalized(
                          districts.find((d) => d.id === selectedDest.districtId)!.name,
                          lang
                        )}
                      </span>
                    )}
                    {userLocation && (
                      <span className="font-bold text-[#054722]">
                        {formatDistance(
                          haversineDistanceKm(userLocation, selectedDest.location),
                          lang
                        )}
                      </span>
                    )}
                  </div>

                  <p className="mt-1.5 line-clamp-2 text-xs text-[#43564A]">
                    {pickLocalized(selectedDest.description, lang)}
                  </p>
                </div>
              </div>

              {/* Sub-locations preview when expanded or available */}
              {activeSubLocations.length > 0 && (
                <div className="mt-3 rounded-2xl bg-[#FAF9F5] p-2.5 ring-1 ring-[#E6E0D0]">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-[#054722]">
                    <span className="inline-flex items-center gap-1">
                      <Compass className="h-3.5 w-3.5" />
                      {activeSubLocations.length}{' '}
                      {lang === 'km' ? 'ទីកន្លែងតូចៗលើផែនទី' : 'POIs inside shown on map'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSheetExpanded((e) => !e)}
                      className="underline"
                    >
                      {sheetExpanded
                        ? lang === 'km'
                          ? 'បង្រួម'
                          : 'Less'
                        : lang === 'km'
                        ? 'មើលបន្ថែម'
                        : 'Expand'}
                    </button>
                  </div>
                  {sheetExpanded && (
                    <div className="max-h-32 space-y-1.5 overflow-y-auto pt-1">
                      {activeSubLocations.map((sub, i) => (
                        <div
                          key={sub.id}
                          className="flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="truncate font-semibold text-[#111E16]">
                            {i + 1}. {pickLocalized(sub.name, lang)}
                          </span>
                          <a
                            href={getGoogleMapsDirectionsUrl(sub.location, userLocation)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 font-bold text-[#054722]"
                          >
                            {t('directions', lang)}
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="mt-3 grid grid-cols-2 gap-2">
                <Link
                  to={`/places/${selectedDest.slug}`}
                  className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-[#054722] text-xs font-bold text-white"
                >
                  <span>{lang === 'km' ? 'មើលព័ត៌មានលម្អិត' : 'View Details'}</span>
                  <ChevronRight className="h-4 w-4" />
                </Link>
                <a
                  href={getGoogleMapsDirectionsUrl(selectedDest.location, userLocation)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#F5C400] text-xs font-extrabold text-[#022B13]"
                >
                  <Navigation className="h-4 w-4" />
                  <span>{t('directions', lang)}</span>
                </a>
              </div>
            </div>
          )}

          {/* Selected Food/Stay Service Sheet */}
          {selectedService && !mobileListOpen && (
            <div className="absolute inset-x-3 bottom-3 z-[450] mx-auto max-w-xl rounded-3xl bg-white p-4 shadow-2xl ring-1 ring-[#E6E0D0] lg:left-4 lg:right-auto lg:w-[400px]">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="rounded-full bg-[#FEF6D6] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#054722]">
                    {selectedService.type}
                  </span>
                  <h3 className="mt-1 text-base font-extrabold text-[#111E16]">
                    {pickLocalized(selectedService.name, lang)}
                  </h3>
                  <p className="text-xs text-[#6C8073]">{selectedService.address}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedService(null)}
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF9F5]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <a
                href={getGoogleMapsDirectionsUrl(selectedService.location, userLocation)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#054722] text-xs font-bold text-white"
              >
                <Navigation className="h-4 w-4 text-[#F5C400]" />
                {t('directions', lang)}
              </a>
            </div>
          )}

          {/* Mobile List Overlay */}
          {mobileListOpen && (
            <div className="absolute inset-0 z-[460] overflow-y-auto bg-[#FAF9F5] px-4 pb-24 pt-28 lg:hidden">
              <div className="space-y-3">
                {filteredDestinations.map((dest) => (
                  <DestinationCard
                    key={dest.id}
                    destination={dest}
                    variant="list"
                    distanceKm={
                      userLocation ? haversineDistanceKm(userLocation, dest.location) : null
                    }
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
};
