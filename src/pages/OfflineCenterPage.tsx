import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  Compass,
  Database,
  Download,
  HardDrive,
  Image as ImageIcon,
  Layers,
  Map as MapIcon,
  MapPin,
  Navigation,
  Pause,
  Play,
  RefreshCw,
  Route as RouteIcon,
  Search,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { PhotoLightbox } from '../components/ui/PhotoLightbox';
import { CAMBODIA_PROVINCES, getProvinceById } from '../data/cambodiaProvinces';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { pickLocalized } from '../lib/i18n';
import {
  getAllOfflineDestinations,
  getAllOfflineProvinces,
  getAllOfflineRoutes,
  type OfflineDestinationRecord,
  type OfflineProvinceRecord,
  type OfflineRouteRecord,
} from '../lib/offlineDb';
import {
  cancelProvinceDownload,
  deleteProvinceMap,
  downloadProvinceMap,
  estimateProvinceDownload,
  formatBytes,
  getStorageQuotaInfo,
  pauseProvinceDownload,
  requestPersistentStorage,
  subscribeProvinceDownloads,
  type StorageQuotaInfo,
} from '../lib/offlineMaps';
import {
  downloadDestinationOffline,
  extractOfflinePhotos,
  removeDestinationOffline,
  searchOfflineDestinations,
} from '../lib/offlineDestinations';
import { downloadProvinceRoadNetwork } from '../lib/offlineRouting';
import type { Destination } from '../types';

type OfflineTab =
  | 'maps'
  | 'provinces'
  | 'destinations'
  | 'photos'
  | 'storage'
  | 'manage';

export const OfflineCenterPage: React.FC = () => {
  const { lang, destinations, activities, subLocations, categories, districts, showToast } =
    useApp();
  const isOnline = useOnlineStatus();

  const [activeTab, setActiveTab] = useState<OfflineTab>('provinces');
  const [provinceRecords, setProvinceRecords] = useState<Record<string, OfflineProvinceRecord>>({});
  const [offlineDests, setOfflineDests] = useState<OfflineDestinationRecord[]>([]);
  const [savedRoutes, setSavedRoutes] = useState<OfflineRouteRecord[]>([]);
  const [quotaInfo, setQuotaInfo] = useState<StorageQuotaInfo>({
    usageBytes: 0,
    quotaBytes: 0,
    availableBytes: 0,
    persisted: false,
    supported: false,
  });

  const [provinceSearch, setProvinceSearch] = useState('');
  const [destSearch, setDestSearch] = useState('');
  const [downloadingRoadId, setDownloadingRoadId] = useState<string | null>(null);
  const [downloadingDestId, setDownloadingDestId] = useState<string | null>(null);
  const [viewingOfflineDest, setViewingOfflineDest] = useState<OfflineDestinationRecord | null>(
    null
  );
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const loadAllState = useCallback(async () => {
    const [provs, dests, routes, quota] = await Promise.all([
      getAllOfflineProvinces(),
      getAllOfflineDestinations(),
      getAllOfflineRoutes(),
      getStorageQuotaInfo(),
    ]);
    const map: Record<string, OfflineProvinceRecord> = {};
    for (const p of provs) map[p.provinceId] = p;
    setProvinceRecords(map);
    setOfflineDests(dests);
    setSavedRoutes(routes);
    setQuotaInfo(quota);
  }, []);

  useEffect(() => {
    document.title =
      lang === 'km' ? 'មជ្ឈមណ្ឌលអហ្វឡាញ — តោះដើរលេង' : 'Offline Center — TosDerLeng';
    loadAllState();
    const unsub = subscribeProvinceDownloads((updated) => {
      setProvinceRecords((prev) => ({
        ...prev,
        [updated.provinceId]: updated,
      }));
      if (updated.status === 'downloaded' || updated.status === 'idle' || updated.status === 'failed') {
        getStorageQuotaInfo().then(setQuotaInfo);
      }
    });
    return unsub;
  }, [lang, loadAllState]);

  const downloadedProvinces = useMemo(
    () =>
      CAMBODIA_PROVINCES.filter(
        (p) =>
          provinceRecords[p.id]?.status === 'downloaded' ||
          provinceRecords[p.id]?.roadNetworkDownloaded
      ),
    [provinceRecords]
  );

  const activeQueueProvinces = useMemo(
    () =>
      CAMBODIA_PROVINCES.filter((p) => {
        const st = provinceRecords[p.id]?.status;
        return st === 'downloading' || st === 'paused' || st === 'failed';
      }),
    [provinceRecords]
  );

  const filteredProvinces = useMemo(() => {
    const q = provinceSearch.trim().toLowerCase();
    if (!q) return CAMBODIA_PROVINCES;
    return CAMBODIA_PROVINCES.filter(
      (p) => p.name.km.toLowerCase().includes(q) || p.name.en.toLowerCase().includes(q)
    );
  }, [provinceSearch]);

  const filteredOfflineDests = useMemo(
    () => searchOfflineDestinations(offlineDests, destSearch),
    [offlineDests, destSearch]
  );

  const offlinePhotos = useMemo(() => extractOfflinePhotos(offlineDests), [offlineDests]);

  const totalAppOfflineBytes = useMemo(() => {
    const provBytes = Object.values(provinceRecords).reduce(
      (acc, r) => acc + (r.downloadedBytes || 0) + (r.roadBytes || 0),
      0
    );
    const destBytes = offlineDests.reduce((acc, d) => acc + (d.cachedBytes || 0), 0);
    return provBytes + destBytes;
  }, [provinceRecords, offlineDests]);

  const handleDownloadProvince = async (provinceId: string) => {
    if (!isOnline) {
      showToast(
        lang === 'km'
          ? 'ត្រូវការអ៊ីនធឺណិតដើម្បីទាញយកផែនទី'
          : 'Internet connection required to download maps'
      );
      return;
    }
    const res = await downloadProvinceMap(provinceId);
    if (res.error === 'INSUFFICIENT_STORAGE') {
      showToast(
        lang === 'km'
          ? 'ទំហំផ្ទុកឧបករណ៍មិនគ្រប់គ្រាន់ទេ សូមលុបផែនទីខ្លះចេញសិន'
          : 'Insufficient device storage — delete unused maps first'
      );
    } else if (res.status === 'downloaded') {
      showToast(
        lang === 'km'
          ? 'ទាញយកផែនទីខេត្តបានជោគជ័យ!'
          : 'Province map downloaded for offline use!'
      );
    } else if (res.status === 'failed') {
      showToast(
        lang === 'km'
          ? 'ការទាញយកបរាជ័យខ្លះៗ — ចុចសាកល្បងម្តងទៀត'
          : 'Download partially failed — tap Retry'
      );
    }
  };

  const handleDownloadRoads = async (provinceId: string) => {
    if (!isOnline) {
      showToast(
        lang === 'km'
          ? 'ត្រូវការអ៊ីនធឺណិតដើម្បីទាញយកទិន្នន័យផ្លូវថ្នល់'
          : 'Internet connection required to download road network'
      );
      return;
    }
    setDownloadingRoadId(provinceId);
    try {
      const graph = await downloadProvinceRoadNetwork(provinceId);
      await loadAllState();
      showToast(
        lang === 'km'
          ? `បានទាញយកបណ្តាញផ្លូវថ្នល់ (${graph.nodeCount.toLocaleString()} ចំណុច)`
          : `Road network ready (${graph.nodeCount.toLocaleString()} nodes)`
      );
    } catch {
      showToast(
        lang === 'km'
          ? 'មិនអាចទាញយកទិន្នន័យផ្លូវថ្នល់បានទេ សូមព្យាយាមម្តងទៀត'
          : 'Road network download failed — Overpass server may be busy, please retry'
      );
    } finally {
      setDownloadingRoadId(null);
    }
  };

  const handleDeleteProvince = async (provinceId: string) => {
    await deleteProvinceMap(provinceId);
    await loadAllState();
    showToast(lang === 'km' ? 'បានលុបផែនទីខេត្តចេញពីឧបករណ៍' : 'Province offline data deleted');
  };

  const handleSaveDestinationOffline = async (dest: Destination) => {
    if (!isOnline) {
      showToast(
        lang === 'km'
          ? 'ត្រូវការអ៊ីនធឺណិតដើម្បីទាញយកព័ត៌មានទីកន្លែង'
          : 'Connect to internet to download destination details & photos'
      );
      return;
    }
    setDownloadingDestId(dest.id);
    try {
      await downloadDestinationOffline({
        destination: dest,
        activities: activities.filter((a) => a.destinationId === dest.id),
        subLocations: subLocations.filter((s) => s.destinationId === dest.id),
        category: categories.find((c) => c.id === dest.categoryId),
        district: districts.find((d) => d.id === dest.districtId),
      });
      await loadAllState();
      showToast(
        lang === 'km'
          ? 'បានរក្សាទុកទីកន្លែង និងរូបភាពសម្រាប់ប្រើអហ្វឡាញ!'
          : 'Destination & photos saved for offline use!'
      );
    } finally {
      setDownloadingDestId(null);
    }
  };

  const handleRemoveOfflineDest = async (id: string) => {
    await removeDestinationOffline(id);
    await loadAllState();
    if (viewingOfflineDest?.id === id) setViewingOfflineDest(null);
    showToast(lang === 'km' ? 'បានលុបចេញពីទិន្នន័យអហ្វឡាញ' : 'Removed from offline storage');
  };

  const handleRequestPersist = async () => {
    const granted = await requestPersistentStorage();
    const q = await getStorageQuotaInfo();
    setQuotaInfo(q);
    showToast(
      granted
        ? lang === 'km'
          ? 'បានបើកការរក្សាទុកអចិន្ត្រៃយ៍ដោយជោគជ័យ!'
          : 'Persistent browser storage enabled!'
        : lang === 'km'
        ? 'កម្មវិធីរុករកមិនអនុញ្ញាតការរក្សាទុកអចិន្ត្រៃយ៍ដោយស្វ័យប្រវត្តិទេ (សូមដំឡើងជា PWA)'
        : 'Browser did not grant persistent storage automatically (install as PWA for best durability)'
    );
  };

  const tabs: Array<{ id: OfflineTab; labelKm: string; labelEn: string; count?: number }> = [
    { id: 'maps', labelKm: 'ផែនទីបានទាញយក', labelEn: 'Downloaded Maps', count: downloadedProvinces.length },
    { id: 'provinces', labelKm: 'ខេត្តទាំង ២៥', labelEn: 'Available Provinces', count: CAMBODIA_PROVINCES.length },
    { id: 'destinations', labelKm: 'ទីកន្លែងអហ្វឡាញ', labelEn: 'Saved Destinations', count: offlineDests.length },
    { id: 'photos', labelKm: 'រូបភាពអហ្វឡាញ', labelEn: 'Offline Photos', count: offlinePhotos.length },
    { id: 'storage', labelKm: 'ទំហំផ្ទុក', labelEn: 'Storage Usage' },
    { id: 'manage', labelKm: 'គ្រប់គ្រងការទាញយក', labelEn: 'Manage Downloads', count: activeQueueProvinces.length },
  ];

  const getStatusBadge = (rec?: OfflineProvinceRecord) => {
    const st = rec?.status || 'idle';
    if (st === 'downloaded') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {lang === 'km' ? 'បានទាញយក' : 'Downloaded'}
        </span>
      );
    }
    if (st === 'downloading') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-sky-900">
          <RefreshCw className="h-3 w-3 animate-spin" />
          {lang === 'km' ? 'កំពុងទាញយក' : 'Downloading'}
        </span>
      );
    }
    if (st === 'paused') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
          <Pause className="h-3 w-3" />
          {lang === 'km' ? 'បានផ្អាក' : 'Paused'}
        </span>
      );
    }
    if (st === 'failed') {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-900">
          <AlertTriangle className="h-3 w-3" />
          {rec?.error === 'INSUFFICIENT_STORAGE'
            ? lang === 'km'
              ? 'ទំហំផ្ទុកពេញ'
              : 'Storage Full'
            : lang === 'km'
            ? 'បរាជ័យ'
            : 'Failed'}
        </span>
      );
    }
    return null;
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-5 lg:px-6 lg:py-8">
        {/* Hero Header */}
        <section className="rounded-3xl bg-gradient-to-br from-[#054722] to-[#022B13] p-5 text-white shadow-md sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-[#F5C400]">
                  <CloudOff className="h-3.5 w-3.5" />
                  {lang === 'km' ? 'មុខងារអហ្វឡាញ PWA' : 'PWA Offline Mode'}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                    isOnline ? 'bg-emerald-400/20 text-emerald-100' : 'bg-amber-400/25 text-amber-100'
                  }`}
                >
                  {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
                  {isOnline
                    ? lang === 'km'
                      ? 'កំពុងអនឡាញ'
                      : 'Online'
                    : lang === 'km'
                    ? 'កំពុងអហ្វឡាញ'
                    : 'Offline'}
                </span>
              </div>

              <h1 className="mt-2.5 text-2xl font-extrabold leading-snug tracking-normal sm:text-3xl">
                {lang === 'km' ? 'មជ្ឈមណ្ឌលអហ្វឡាញ តោះដើរលេង' : 'TosDerLeng Offline Center'}
              </h1>
              <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#E5F3EA]/85 sm:text-sm">
                {lang === 'km'
                  ? 'ទាញយកផែនទីខេត្ត ផ្លូវថ្នល់ ទីកន្លែងទេសចរណ៍ និងរូបភាពទុកក្នុងទូរសព្ទ ដើម្បីមើលផែនទី និងរុករកតាម GPS ដោយមិនបាច់មានអ៊ីនធឺណិត។'
                  : 'Download Cambodian province maps, road networks, destinations, and photos to browse and navigate via GPS without an internet connection.'}
              </p>
            </div>

            <Link
              to="/offline/navigate"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-2xl bg-[#F5C400] px-4 text-xs font-extrabold text-[#022B13] shadow-sm transition hover:bg-[#E5B300]"
            >
              <Navigation className="h-4 w-4" />
              <span>{lang === 'km' ? 'បើកការរុករក GPS អហ្វឡាញ' : 'Open Offline GPS Nav'}</span>
            </Link>
          </div>

          {/* Quick Summary KPIs */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
              <div className="text-[11px] text-[#E5F3EA]/75">
                {lang === 'km' ? 'ផែនទីបានទាញយក' : 'Downloaded Maps'}
              </div>
              <div className="mt-0.5 text-lg font-extrabold text-white">
                {downloadedProvinces.length}
              </div>
            </div>
            <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
              <div className="text-[11px] text-[#E5F3EA]/75">
                {lang === 'km' ? 'ទីកន្លែងអហ្វឡាញ' : 'Offline Places'}
              </div>
              <div className="mt-0.5 text-lg font-extrabold text-white">{offlineDests.length}</div>
            </div>
            <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
              <div className="text-[11px] text-[#E5F3EA]/75">
                {lang === 'km' ? 'រូបភាពអហ្វឡាញ' : 'Offline Photos'}
              </div>
              <div className="mt-0.5 text-lg font-extrabold text-white">{offlinePhotos.length}</div>
            </div>
            <div className="rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
              <div className="text-[11px] text-[#E5F3EA]/75">
                {lang === 'km' ? 'ទំហំផ្ទុកសរុប' : 'Offline Storage'}
              </div>
              <div className="mt-0.5 text-lg font-extrabold text-[#F5C400]">
                {formatBytes(totalAppOfflineBytes)}
              </div>
            </div>
          </div>
        </section>

        {/* 6 Section Tabs */}
        <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto pb-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-2xl px-4 text-xs font-bold transition ${
                  active
                    ? 'bg-[#054722] text-white shadow-sm'
                    : 'bg-white text-[#43564A] ring-1 ring-[#E6E0D0] hover:bg-[#E5F3EA]'
                }`}
              >
                <span>{lang === 'km' ? tab.labelKm : tab.labelEn}</span>
                {tab.count !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                      active ? 'bg-white/20 text-[#F5C400]' : 'bg-[#FAF9F5] text-[#054722]'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* SECTION 1: DOWNLOADED MAPS */}
        {activeTab === 'maps' && (
          <section className="mt-5 space-y-4">
            {downloadedProvinces.length === 0 ? (
              <div className="rounded-3xl bg-white p-8 text-center shadow-sm ring-1 ring-[#E6E0D0]">
                <MapIcon className="mx-auto h-10 w-10 text-[#6C8073]" />
                <h2 className="mt-3 text-base font-extrabold text-[#111E16]">
                  {lang === 'km' ? 'មិនទាន់មានផែនទីបានទាញយកទេ' : 'No downloaded province maps yet'}
                </h2>
                <p className="mt-1 text-xs text-[#6C8073]">
                  {lang === 'km'
                    ? 'សូមជ្រើសរើសខេត្តក្នុងបញ្ជី «ខេត្តទាំង ២៥» ដើម្បីទាញយកផែនទី និងផ្លូវថ្នល់សម្រាប់ប្រើអហ្វឡាញ។'
                    : 'Choose a province under "Available Provinces" to download map tiles and road networks for offline navigation.'}
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('provinces')}
                  className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#054722] px-4 text-xs font-bold text-white"
                >
                  <Download className="h-4 w-4 text-[#F5C400]" />
                  {lang === 'km' ? 'មើលខេត្តដែលអាចទាញយក' : 'Browse Available Provinces'}
                </button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {downloadedProvinces.map((prov) => {
                  const rec = provinceRecords[prov.id];
                  const loadingRoad = downloadingRoadId === prov.id;
                  return (
                    <div
                      key={prov.id}
                      className="flex flex-col justify-between rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0]"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-extrabold text-[#111E16]">
                              {pickLocalized(prov.name, lang)}
                            </h3>
                            <p className="text-[11px] text-[#6C8073]">
                              {lang === 'km' ? prov.name.en : prov.name.km}
                            </p>
                          </div>
                          {getStatusBadge(rec)}
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-[#43564A]">
                          <span className="rounded-lg bg-[#FAF9F5] px-2.5 py-1 font-semibold ring-1 ring-[#E6E0D0]">
                            <Layers className="mr-1 inline h-3 w-3 text-[#054722]" />
                            {rec?.downloadedTiles ?? 0} {lang === 'km' ? 'ផ្ទាំង' : 'tiles'} (
                            {formatBytes(rec?.downloadedBytes ?? 0)})
                          </span>
                          <span
                            className={`rounded-lg px-2.5 py-1 font-semibold ring-1 ${
                              rec?.roadNetworkDownloaded
                                ? 'bg-emerald-50 text-emerald-900 ring-emerald-200'
                                : 'bg-amber-50 text-amber-900 ring-amber-200'
                            }`}
                          >
                            <RouteIcon className="mr-1 inline h-3 w-3" />
                            {rec?.roadNetworkDownloaded
                              ? `${lang === 'km' ? 'មានផ្លូវថ្នល់' : 'Roads ready'} (${formatBytes(
                                  rec.roadBytes
                                )})`
                              : lang === 'km'
                              ? 'មិនទាន់មានផ្លូវថ្នល់'
                              : 'No road data'}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <Link
                          to={`/offline/navigate?province=${prov.id}`}
                          className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-xl bg-[#054722] px-3 text-xs font-bold text-white"
                        >
                          <Navigation className="h-3.5 w-3.5 text-[#F5C400]" />
                          {lang === 'km' ? 'បើកផែនទី' : 'Open Map'}
                        </Link>
                        {!rec?.roadNetworkDownloaded && (
                          <button
                            type="button"
                            disabled={loadingRoad || !isOnline}
                            onClick={() => handleDownloadRoads(prov.id)}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#F5C400] px-3 text-xs font-extrabold text-[#022B13] disabled:opacity-50"
                          >
                            <RouteIcon className="h-3.5 w-3.5" />
                            {loadingRoad
                              ? lang === 'km'
                                ? 'កំពុងទាញ...'
                                : 'Loading...'
                              : lang === 'km'
                              ? 'ទាញយកផ្លូវ'
                              : 'Get Roads'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteProvince(prov.id)}
                          aria-label="Delete province"
                          className="flex h-[38px] w-[38px] items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* SECTION 2: AVAILABLE PROVINCES */}
        {activeTab === 'provinces' && (
          <section className="mt-5 space-y-4">
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C8073]" />
              <input
                type="search"
                value={provinceSearch}
                onChange={(e) => setProvinceSearch(e.target.value)}
                placeholder={
                  lang === 'km'
                    ? 'ស្វែងរកខេត្ត ដូចជា បាត់ដំបង សៀមរាប កំពត...'
                    : 'Search provinces, e.g. Battambang, Siem Reap, Kampot...'
                }
                className="h-11 w-full rounded-2xl bg-white pl-10 pr-4 text-sm ring-1 ring-[#E6E0D0] focus:outline-none focus:ring-2 focus:ring-[#054722]"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filteredProvinces.map((prov) => {
                const rec = provinceRecords[prov.id];
                const est = estimateProvinceDownload(prov);
                const status = rec?.status || 'idle';
                const total = rec?.totalTiles || est.tileCount;
                const pct =
                  total > 0 ? Math.min(100, Math.round(((rec?.downloadedTiles || 0) / total) * 100)) : 0;
                const loadingRoad = downloadingRoadId === prov.id;

                return (
                  <div
                    key={prov.id}
                    className="flex flex-col justify-between rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="truncate text-base font-extrabold text-[#111E16]">
                              {pickLocalized(prov.name, lang)}
                            </h3>
                            {prov.featured && (
                              <span className="rounded-full bg-[#FEF6D6] px-2 py-0.5 text-[10px] font-bold text-[#054722]">
                                ★
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#6C8073]">
                            {lang === 'km' ? prov.name.en : prov.name.km} • ~{est.estimatedMB} MB (
                            {est.tileCount} {lang === 'km' ? 'ផ្ទាំង' : 'tiles'})
                          </p>
                        </div>
                        {getStatusBadge(rec)}
                      </div>

                      {/* Progress Bar for downloading / paused / failed */}
                      {(status === 'downloading' || status === 'paused' || status === 'failed') && (
                        <div className="mt-3">
                          <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[#43564A]">
                            <span>
                              {rec?.downloadedTiles ?? 0} / {total}
                            </span>
                            <span>{pct}%</span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#E6E0D0]">
                            <div
                              className={`h-full rounded-full transition-all ${
                                status === 'failed'
                                  ? 'bg-rose-500'
                                  : status === 'paused'
                                  ? 'bg-amber-500'
                                  : 'bg-[#054722]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Road network indicator */}
                      {rec?.roadNetworkDownloaded && (
                        <div className="mt-2.5 inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-900">
                          <RouteIcon className="h-3.5 w-3.5" />
                          {lang === 'km'
                            ? `មានបណ្តាញផ្លូវអហ្វឡាញ (${formatBytes(rec.roadBytes)})`
                            : `Offline road routing ready (${formatBytes(rec.roadBytes)})`}
                        </div>
                      )}
                    </div>

                    {/* Province Action Controls */}
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {status === 'idle' && (
                        <button
                          type="button"
                          onClick={() => handleDownloadProvince(prov.id)}
                          className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#054722] px-3 text-xs font-bold text-white transition hover:bg-[#0A5E2E]"
                        >
                          <Download className="h-4 w-4 text-[#F5C400]" />
                          {lang === 'km' ? 'ទាញយកផែនទី' : 'Download Map'}
                        </button>
                      )}

                      {status === 'downloading' && (
                        <>
                          <button
                            type="button"
                            onClick={() => pauseProvinceDownload(prov.id)}
                            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-100 px-3 text-xs font-bold text-amber-950"
                          >
                            <Pause className="h-4 w-4" />
                            {lang === 'km' ? 'ផ្អាក' : 'Pause'}
                          </button>
                          <button
                            type="button"
                            onClick={() => cancelProvinceDownload(prov.id)}
                            className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-rose-50 px-3 text-xs font-bold text-rose-700 ring-1 ring-rose-200"
                          >
                            <X className="h-4 w-4" />
                            {lang === 'km' ? 'បោះបង់' : 'Cancel'}
                          </button>
                        </>
                      )}

                      {status === 'paused' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDownloadProvince(prov.id)}
                            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#054722] px-3 text-xs font-bold text-white"
                          >
                            <Play className="h-4 w-4 text-[#F5C400]" />
                            {lang === 'km' ? 'បន្តទាញយក' : 'Resume'}
                          </button>
                          <button
                            type="button"
                            onClick={() => cancelProvinceDownload(prov.id)}
                            className="inline-flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-rose-50 px-3 text-xs font-bold text-rose-700 ring-1 ring-rose-200"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}

                      {status === 'failed' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDownloadProvince(prov.id)}
                            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#054722] px-3 text-xs font-bold text-white"
                          >
                            <RefreshCw className="h-4 w-4 text-[#F5C400]" />
                            {lang === 'km' ? 'ព្យាយាមម្តងទៀត' : 'Retry'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProvince(prov.id)}
                            className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-rose-50 px-3 text-xs font-bold text-rose-700 ring-1 ring-rose-200"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}

                      {status === 'downloaded' && (
                        <>
                          <Link
                            to={`/offline/navigate?province=${prov.id}`}
                            className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E5F3EA] px-3 text-xs font-bold text-[#054722]"
                          >
                            <Navigation className="h-4 w-4" />
                            {lang === 'km' ? 'រុករក GPS' : 'Navigate'}
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDeleteProvince(prov.id)}
                            className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-700 ring-1 ring-rose-200"
                            aria-label="Delete province"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}

                      {/* Optional Road-Network Download Button for Offline A* Routing */}
                      {!rec?.roadNetworkDownloaded && status !== 'downloading' && (
                        <button
                          type="button"
                          disabled={loadingRoad || !isOnline}
                          onClick={() => handleDownloadRoads(prov.id)}
                          title={
                            lang === 'km'
                              ? 'ទាញយកទិន្នន័យផ្លូវថ្នល់សម្រាប់គណនាផ្លូវអហ្វឡាញ'
                              : 'Download road network for offline A* routing'
                          }
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-[#FAF9F5] px-3 text-[11px] font-bold text-[#054722] ring-1 ring-[#E6E0D0] transition hover:bg-[#FEF6D6] disabled:opacity-50"
                        >
                          <RouteIcon className="h-3.5 w-3.5 text-[#C5930B]" />
                          {loadingRoad
                            ? lang === 'km'
                              ? 'កំពុងទាញ...'
                              : 'Loading...'
                            : lang === 'km'
                            ? '+ ផ្លូវថ្នល់'
                            : '+ Roads'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* SECTION 3: SAVED DESTINATIONS (with Offline Search) */}
        {activeTab === 'destinations' && (
          <section className="mt-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[240px] flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C8073]" />
                <input
                  type="search"
                  value={destSearch}
                  onChange={(e) => setDestSearch(e.target.value)}
                  placeholder={
                    lang === 'km'
                      ? 'ស្វែងរកទីកន្លែងអហ្វឡាញ (ដំណើរការគ្មានអ៊ីនធឺណិត)...'
                      : 'Search downloaded destinations (works offline)...'
                  }
                  className="h-11 w-full rounded-2xl bg-white pl-10 pr-4 text-sm ring-1 ring-[#E6E0D0] focus:outline-none focus:ring-2 focus:ring-[#054722]"
                />
              </div>
              <span className="text-xs font-bold text-[#6C8073]">
                {filteredOfflineDests.length} / {offlineDests.length}{' '}
                {lang === 'km' ? 'ទីកន្លែង' : 'destinations'}
              </span>
            </div>

            {filteredOfflineDests.length === 0 ? (
              <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-[#E6E0D0]">
                <MapPin className="mx-auto h-10 w-10 text-[#6C8073]" />
                <p className="mt-2 text-sm font-bold text-[#111E16]">
                  {lang === 'km'
                    ? 'មិនទាន់មានទីកន្លែងរក្សាទុកអហ្វឡាញទេ'
                    : 'No offline destinations saved yet'}
                </p>
                <p className="mt-1 text-xs text-[#6C8073]">
                  {lang === 'km'
                    ? 'ទាញយកទីកន្លែងពីខាងក្រោម ឬចុច «រក្សាទុកអហ្វឡាញ» លើទំព័រព័ត៌មានលម្អិតទីកន្លែង។'
                    : 'Download places below or tap "Save Offline" on any destination detail page.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredOfflineDests.map((rec) => (
                  <div
                    key={rec.id}
                    className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-[#E6E0D0]"
                  >
                    <div className="flex gap-3 p-3">
                      <img
                        src={rec.destination.coverImage}
                        alt={pickLocalized(rec.destination.name, lang)}
                        className="h-20 w-20 shrink-0 rounded-xl object-cover bg-[#E5F3EA]"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-extrabold text-[#111E16]">
                          {pickLocalized(rec.destination.name, lang)}
                        </h3>
                        <p className="mt-0.5 truncate text-[11px] text-[#6C8073]">
                          {rec.destination.location.address}
                        </p>
                        <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] font-bold text-[#054722]">
                          <span className="rounded-md bg-[#E5F3EA] px-2 py-0.5">
                            {rec.cachedPhotoCount} {lang === 'km' ? 'រូបភាព' : 'photos'}
                          </span>
                          <span className="rounded-md bg-[#FAF9F5] px-2 py-0.5 text-[#43564A] ring-1 ring-[#E6E0D0]">
                            {formatBytes(rec.cachedBytes)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 border-t border-[#E6E0D0] bg-[#FAF9F5] p-2.5">
                      <button
                        type="button"
                        onClick={() => setViewingOfflineDest(rec)}
                        className="min-h-[36px] flex-1 rounded-xl bg-white px-3 text-xs font-bold text-[#054722] ring-1 ring-[#E6E0D0]"
                      >
                        {lang === 'km' ? 'មើលព័ត៌មានអហ្វឡាញ' : 'View Offline'}
                      </button>
                      <Link
                        to={`/offline/navigate?dest=${rec.id}`}
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[#054722] px-3 text-xs font-bold text-white"
                      >
                        <Navigation className="h-3.5 w-3.5 text-[#F5C400]" />
                        {lang === 'km' ? 'នាំផ្លូវ' : 'Nav'}
                      </Link>
                      <button
                        type="button"
                        onClick={() => handleRemoveOfflineDest(rec.id)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-700"
                        aria-label="Remove offline destination"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Quick-Download Destinations from Catalog when Online */}
            {isOnline && destinations.length > 0 && (
              <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0] sm:p-5">
                <h2 className="text-base font-extrabold text-[#111E16]">
                  {lang === 'km'
                    ? 'ទាញយកទីកន្លែងបន្ថែមសម្រាប់អហ្វឡាញ'
                    : 'Download More Destinations for Offline'}
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {destinations
                    .filter((d) => !offlineDests.some((o) => o.id === d.id))
                    .slice(0, 9)
                    .map((dest) => {
                      const busy = downloadingDestId === dest.id;
                      return (
                        <div
                          key={dest.id}
                          className="flex items-center justify-between gap-2 rounded-2xl bg-[#FAF9F5] p-2.5 ring-1 ring-[#E6E0D0]"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-extrabold text-[#111E16]">
                              {pickLocalized(dest.name, lang)}
                            </div>
                            <div className="truncate text-[11px] text-[#6C8073]">
                              {dest.location.address}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleSaveDestinationOffline(dest)}
                            className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-xl bg-[#054722] px-3 text-[11px] font-bold text-white disabled:opacity-50"
                          >
                            <Download className="h-3.5 w-3.5 text-[#F5C400]" />
                            {busy
                              ? lang === 'km'
                                ? 'កំពុងទាញ...'
                                : 'Saving...'
                              : lang === 'km'
                              ? 'ទាញយក'
                              : 'Save'}
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* SECTION 4: OFFLINE PHOTOS */}
        {activeTab === 'photos' && (
          <section className="mt-5">
            {offlinePhotos.length === 0 ? (
              <div className="rounded-3xl bg-white p-8 text-center ring-1 ring-[#E6E0D0]">
                <ImageIcon className="mx-auto h-10 w-10 text-[#6C8073]" />
                <p className="mt-2 text-sm font-bold text-[#111E16]">
                  {lang === 'km' ? 'មិនទាន់មានរូបភាពអហ្វឡាញទេ' : 'No offline photos cached yet'}
                </p>
                <p className="mt-1 text-xs text-[#6C8073]">
                  {lang === 'km'
                    ? 'រក្សាទុកទីកន្លែងសម្រាប់អហ្វឡាញ ដើម្បីទាញយករូបភាពមកទុកមើលពេលគ្មានអ៊ីនធឺណិត។'
                    : 'Save destinations offline to cache their photos for offline viewing.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                {offlinePhotos.map((photo, idx) => (
                  <button
                    key={photo.url}
                    type="button"
                    onClick={() => setLightboxIdx(idx)}
                    className="group relative aspect-[4/3] overflow-hidden rounded-2xl bg-[#E5F3EA] text-left shadow-sm ring-1 ring-[#E6E0D0]"
                  >
                    <img
                      src={photo.url}
                      alt={lang === 'km' ? photo.destinationNameKm : photo.destinationNameEn}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-2.5">
                      <div className="truncate text-[11px] font-bold text-white">
                        {lang === 'km' ? photo.destinationNameKm : photo.destinationNameEn}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {/* SECTION 5: STORAGE USAGE */}
        {activeTab === 'storage' && (
          <section className="mt-5 space-y-4">
            <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#E5F3EA] text-[#054722]">
                    <HardDrive className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-[#111E16]">
                      {lang === 'km' ? 'ទំហំផ្ទុកអហ្វឡាញសរុប' : 'Total Offline Storage'}
                    </h2>
                    <p className="text-xs text-[#6C8073]">
                      {lang === 'km'
                        ? `ទិន្នន័យតោះដើរលេង៖ ${formatBytes(totalAppOfflineBytes)}`
                        : `TosDerLeng offline data: ${formatBytes(totalAppOfflineBytes)}`}
                      {quotaInfo.supported && quotaInfo.quotaBytes > 0
                        ? ` • ${lang === 'km' ? 'ប្រើប្រាស់កម្មវិធីរុករក' : 'Browser usage'}: ${formatBytes(
                            quotaInfo.usageBytes
                          )} / ${formatBytes(quotaInfo.quotaBytes)}`
                        : ''}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRequestPersist}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold ${
                    quotaInfo.persisted
                      ? 'bg-emerald-100 text-emerald-900'
                      : 'bg-[#054722] text-white'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4" />
                  {quotaInfo.persisted
                    ? lang === 'km'
                      ? 'បានបើកការរក្សាទុកអចិន្ត្រៃយ៍'
                      : 'Persistent Storage Active'
                    : lang === 'km'
                    ? 'ស្នើសុំការរក្សាទុកអចិន្ត្រៃយ៍'
                    : 'Request Persistent Storage'}
                </button>
              </div>

              {quotaInfo.supported && quotaInfo.quotaBytes > 0 && (
                <div className="mt-4">
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#E6E0D0]">
                    <div
                      className="h-full rounded-full bg-[#054722]"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(1, (quotaInfo.usageBytes / quotaInfo.quotaBytes) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                  <div className="mt-1.5 flex justify-between text-[11px] text-[#6C8073]">
                    <span>
                      {lang === 'km' ? 'ទំនេរ៖' : 'Available:'}{' '}
                      {formatBytes(quotaInfo.availableBytes)}
                    </span>
                    <span>
                      {quotaInfo.persisted
                        ? lang === 'km'
                          ? 'ទិន្នន័យត្រូវបានការពារពីការលុបដោយស្វ័យប្រវត្តិ'
                          : 'Protected from automatic browser eviction'
                        : lang === 'km'
                        ? 'ទិន្នន័យអាចត្រូវបានសម្អាតពេលទូរសព្ទពេញ'
                        : 'Best-effort storage (may clear if device is full)'}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Per-province storage breakdown */}
            <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
              <h3 className="text-sm font-extrabold text-[#111E16]">
                {lang === 'km' ? 'ទំហំផ្ទុកតាមខេត្តនីមួយៗ' : 'Storage Used by Province'}
              </h3>
              {downloadedProvinces.length === 0 ? (
                <p className="mt-2 text-xs text-[#6C8073]">
                  {lang === 'km'
                    ? 'មិនទាន់មានទិន្នន័យផែនទីខេត្តណាមួយទេ។'
                    : 'No province map storage used yet.'}
                </p>
              ) : (
                <div className="mt-3 divide-y divide-[#E6E0D0]">
                  {downloadedProvinces.map((prov) => {
                    const rec = provinceRecords[prov.id];
                    const totalBytes = (rec?.downloadedBytes || 0) + (rec?.roadBytes || 0);
                    return (
                      <div
                        key={prov.id}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <div>
                          <div className="text-sm font-bold text-[#111E16]">
                            {pickLocalized(prov.name, lang)}
                          </div>
                          <div className="text-[11px] text-[#6C8073]">
                            {lang === 'km' ? 'ផែនទី' : 'Map'}:{' '}
                            {formatBytes(rec?.downloadedBytes || 0)} •{' '}
                            {lang === 'km' ? 'ផ្លូវថ្នល់' : 'Roads'}:{' '}
                            {formatBytes(rec?.roadBytes || 0)}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-extrabold text-[#054722]">
                            {formatBytes(totalBytes)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDeleteProvince(prov.id)}
                            className="inline-flex items-center gap-1 rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            {lang === 'km' ? 'លុប' : 'Delete'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        )}

        {/* SECTION 6: MANAGE DOWNLOADS */}
        {activeTab === 'manage' && (
          <section className="mt-5 space-y-4">
            <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
              <h2 className="text-base font-extrabold text-[#111E16]">
                {lang === 'km' ? 'ជួរការទាញយកសកម្ម / ផ្អាក / បរាជ័យ' : 'Active, Paused & Failed Downloads'}
              </h2>
              {activeQueueProvinces.length === 0 ? (
                <p className="mt-2 text-xs text-[#6C8073]">
                  {lang === 'km'
                    ? 'មិនមានការទាញយកកំពុងដំណើរការ ឬបរាជ័យទេ។'
                    : 'No active, paused, or failed downloads in queue.'}
                </p>
              ) : (
                <div className="mt-3 space-y-3">
                  {activeQueueProvinces.map((prov) => {
                    const rec = provinceRecords[prov.id];
                    const total = rec?.totalTiles || 1;
                    const pct = Math.min(100, Math.round(((rec?.downloadedTiles || 0) / total) * 100));
                    return (
                      <div
                        key={prov.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FAF9F5] p-3.5 ring-1 ring-[#E6E0D0]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-extrabold text-[#111E16]">
                              {pickLocalized(prov.name, lang)}
                            </span>
                            {getStatusBadge(rec)}
                          </div>
                          <div className="mt-1 text-xs text-[#6C8073]">
                            {rec?.downloadedTiles ?? 0} / {total} ({pct}%)
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {rec?.status === 'downloading' ? (
                            <button
                              type="button"
                              onClick={() => pauseProvinceDownload(prov.id)}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-amber-100 px-3 text-xs font-bold text-amber-950"
                            >
                              <Pause className="h-3.5 w-3.5" /> {lang === 'km' ? 'ផ្អាក' : 'Pause'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleDownloadProvince(prov.id)}
                              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#054722] px-3 text-xs font-bold text-white"
                            >
                              <RefreshCw className="h-3.5 w-3.5 text-[#F5C400]" />
                              {rec?.status === 'paused'
                                ? lang === 'km'
                                  ? 'បន្ត'
                                  : 'Resume'
                                : lang === 'km'
                                ? 'សាកល្បងម្តងទៀត'
                                : 'Retry'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => cancelProvinceDownload(prov.id)}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-rose-50 px-3 text-xs font-bold text-rose-700"
                          >
                            <X className="h-3.5 w-3.5" /> {lang === 'km' ? 'លុបចោល' : 'Cancel'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
              <div className="flex items-center gap-2 text-sm font-extrabold text-[#111E16]">
                <Database className="h-4 w-4 text-[#054722]" />
                <span>{lang === 'km' ? 'សង្ខេបទិន្នន័យអហ្វឡាញ' : 'Offline Data Summary'}</span>
              </div>
              <ul className="mt-3 space-y-2 text-xs text-[#43564A]">
                <li>
                  • {lang === 'km' ? 'ផែនទីខេត្តបានទាញយក' : 'Downloaded provinces'}:{' '}
                  <strong>{downloadedProvinces.length}</strong>
                </li>
                <li>
                  • {lang === 'km' ? 'ទីកន្លែងរក្សាទុកអហ្វឡាញ' : 'Saved offline destinations'}:{' '}
                  <strong>{offlineDests.length}</strong>
                </li>
                <li>
                  • {lang === 'km' ? 'ផ្លូវរុករកបានរក្សាទុក' : 'Saved offline routes'}:{' '}
                  <strong>{savedRoutes.length}</strong>
                </li>
              </ul>
            </div>
          </section>
        )}
      </div>

      {/* Offline Destination Detail Modal (works 100% offline from IndexedDB) */}
      {viewingOfflineDest && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-3 sm:items-center">
          <div className="max-h-[88vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F3EA] px-2.5 py-0.5 text-[10px] font-bold text-[#054722]">
                  <CloudOff className="h-3 w-3" />
                  {lang === 'km' ? 'ទិន្នន័យអហ្វឡាញ' : 'Available Offline'}
                </span>
                <h2 className="mt-1.5 text-xl font-extrabold text-[#111E16]">
                  {pickLocalized(viewingOfflineDest.destination.name, lang)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setViewingOfflineDest(null)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FAF9F5] text-[#43564A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <img
              src={viewingOfflineDest.destination.coverImage}
              alt={pickLocalized(viewingOfflineDest.destination.name, lang)}
              className="mt-3 h-48 w-full rounded-2xl object-cover bg-[#E5F3EA]"
            />

            <p className="mt-3 text-xs leading-relaxed text-[#43564A]">
              {pickLocalized(viewingOfflineDest.destination.description, lang)}
            </p>

            <div className="mt-4 grid gap-2 rounded-2xl bg-[#FAF9F5] p-3 text-xs ring-1 ring-[#E6E0D0]">
              <div>
                <strong className="text-[#054722]">
                  {lang === 'km' ? 'អាសយដ្ឋាន៖' : 'Address:'}
                </strong>{' '}
                {viewingOfflineDest.destination.location.address}
              </div>
              <div>
                <strong className="text-[#054722]">
                  {lang === 'km' ? 'កូអរដោណេ GPS៖' : 'GPS Coordinates:'}
                </strong>{' '}
                {viewingOfflineDest.destination.location.latitude.toFixed(5)},{' '}
                {viewingOfflineDest.destination.location.longitude.toFixed(5)}
              </div>
              {viewingOfflineDest.destination.visitorInfo?.openingHours && (
                <div>
                  <strong className="text-[#054722]">
                    {lang === 'km' ? 'ម៉ោងបើក៖' : 'Hours:'}
                  </strong>{' '}
                  {pickLocalized(viewingOfflineDest.destination.visitorInfo.openingHours, lang)}
                </div>
              )}
              {viewingOfflineDest.destination.visitorInfo?.entranceFee && (
                <div>
                  <strong className="text-[#054722]">
                    {lang === 'km' ? 'សំបុត្រចូល៖' : 'Entrance fee:'}
                  </strong>{' '}
                  {viewingOfflineDest.destination.visitorInfo.entranceFee.local} /{' '}
                  {viewingOfflineDest.destination.visitorInfo.entranceFee.foreigner}
                </div>
              )}
              {viewingOfflineDest.destination.visitorInfo?.tips && (
                <div>
                  <strong className="text-[#054722]">
                    {lang === 'km' ? 'គន្លឹះធ្វើដំណើរ៖' : 'Travel tips:'}
                  </strong>{' '}
                  {pickLocalized(viewingOfflineDest.destination.visitorInfo.tips, lang)}
                </div>
              )}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <Link
                to={`/offline/navigate?dest=${viewingOfflineDest.id}`}
                onClick={() => setViewingOfflineDest(null)}
                className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#054722] text-xs font-bold text-white"
              >
                <Compass className="h-4 w-4 text-[#F5C400]" />
                {lang === 'km' ? 'រុករក GPS អហ្វឡាញ' : 'Navigate Offline'}
              </Link>
              <Link
                to={`/places/${viewingOfflineDest.slug}`}
                onClick={() => setViewingOfflineDest(null)}
                className="flex min-h-[44px] items-center justify-center rounded-xl bg-[#FAF9F5] text-xs font-bold text-[#054722] ring-1 ring-[#E6E0D0]"
              >
                {lang === 'km' ? 'បើកទំព័រពេញ' : 'Full Page'}
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Offline Photos Lightbox */}
      {lightboxIdx !== null && (
        <PhotoLightbox
          photos={offlinePhotos.map((p) => ({
            url: p.url,
            caption: lang === 'km' ? p.destinationNameKm : p.destinationNameEn,
            attribution: 'Offline Cache',
          }))}
          initialIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </AppShell>
  );
};
