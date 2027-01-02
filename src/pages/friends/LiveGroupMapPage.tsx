import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import {
  AlertTriangle,
  ArrowLeft,
  Compass,
  Crosshair,
  ExternalLink,
  MapPin,
  Navigation,
  QrCode,
  Radio,
  Settings,
  ShieldCheck,
  Square,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { AppShell } from '../../components/layout/AppShell';
import { VehicleSelector } from '../../components/friends/VehicleSelector';
import { useLiveGroupSharing } from '../../hooks/useLiveGroupSharing';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import {
  BATTAMBANG_CENTER,
  formatDistance,
  getGoogleMapsDirectionsUrl,
  haversineDistanceKm,
} from '../../lib/geo';
import { pickLocalized } from '../../lib/i18n';
import { createOfflineAwareTileLayer } from '../../lib/offlineMaps';
import {
  setGroupDestination,
  subscribeGroupJoinRequests,
  subscribeGroupLiveLocations,
  subscribeTravelGroup,
  updateMemberVehicle,
} from '../../services/liveFriendsService';
import {
  formatRelativeTime,
  getVehicleLabel,
  isLocationCurrentlyLive,
  VEHICLE_META,
  type GroupJoinRequest,
  type LiveMemberLocation,
  type TravelGroup,
  type VehicleType,
} from '../../types/liveFriends';

export const LiveGroupMapPage: React.FC = () => {
  const { groupId } = useParams<{ groupId: string }>();
  const [searchParams] = useSearchParams();
  const { lang, firebaseUser, profile, destinations, showToast } = useApp();
  const isOnline = useOnlineStatus();

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const destLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);

  const [group, setGroup] = useState<TravelGroup | null>(null);
  const [loading, setLoading] = useState(true);
  const [locations, setLocations] = useState<Record<string, LiveMemberLocation>>({});
  const [pendingRequests, setPendingRequests] = useState<GroupJoinRequest[]>([]);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [followingUid, setFollowingUid] = useState<string | null>(
    () => searchParams.get('follow') || null
  );
  const [showConsentModal, setShowConsentModal] = useState(false);
  const [showVehicleModal, setShowVehicleModal] = useState(false);
  const [showDestModal, setShowDestModal] = useState(false);
  const [nowTick, setNowTick] = useState(() => Date.now());

  // Re-evaluate LIVE vs Stale every 10 seconds so disconnected friends never look live
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 10_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!groupId || !firebaseUser) {
      setLoading(false);
      return;
    }
    const unsubGroup = subscribeTravelGroup(groupId, (g) => {
      setGroup(g);
      setLoading(false);
    });
    const unsubLocs = subscribeGroupLiveLocations(groupId, setLocations);
    return () => {
      unsubGroup();
      unsubLocs();
    };
  }, [groupId, firebaseUser]);

  const isCreator = Boolean(group && firebaseUser && group.creatorId === firebaseUser.uid);

  useEffect(() => {
    if (!groupId || !isCreator) return;
    return subscribeGroupJoinRequests(groupId, setPendingRequests);
  }, [groupId, isCreator]);

  const myMember = firebaseUser && group ? group.members[firebaseUser.uid] : undefined;
  const myVehicle: VehicleType = myMember?.vehicle || 'motorcycle';

  const sharing = useLiveGroupSharing({
    group,
    uid: firebaseUser?.uid || null,
    displayName: profile?.displayName || firebaseUser?.displayName || 'Explorer',
    photoURL: profile?.photoURL || firebaseUser?.photoURL || '',
    vehicle: myVehicle,
  });

  const myLiveLocation = firebaseUser ? locations[firebaseUser.uid] : undefined;

  // Initialize Leaflet Map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [BATTAMBANG_CENTER.latitude, BATTAMBANG_CENTER.longitude],
      zoom: 12,
      zoomControl: false,
    });

    createOfflineAwareTileLayer().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    destLayerRef.current = L.layerGroup().addTo(map);
    routeLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    map.on('dragstart', () => setFollowingUid(null));
    map.on('click', () => setSelectedUid(null));

    return () => {
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      destLayerRef.current = null;
      routeLayerRef.current = null;
    };
  }, [loading, group?.id]);

  // Render Friend Markers with profile picture, color ring, name, vehicle icon, and LIVE/Offline badge
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer || !group) return;
    layer.clearLayers();

    group.memberIds.forEach((uid) => {
      const member = group.members[uid];
      const loc = locations[uid];
      if (!member || !loc) return;

      const isLive = isLocationCurrentlyLive(loc, nowTick);
      const isMe = uid === firebaseUser?.uid;
      const isFollowed = followingUid === uid;
      const emoji = VEHICLE_META[loc.vehicle || member.vehicle]?.emoji || '🏍️';
      const safeName = (member.displayName || 'Friend').slice(0, 14).replace(/</g, '&lt;');
      const avatarHtml = member.photoURL
        ? `<img src="${member.photoURL}" alt="" style="width:34px;height:34px;border-radius:9999px;object-fit:cover;display:block;" />`
        : `<div style="width:34px;height:34px;border-radius:9999px;background:${member.color};color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;">${safeName.slice(0, 1).toUpperCase()}</div>`;

      const html = `
        <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);pointer-events:auto;">
          <div style="position:relative;padding:2px;border-radius:9999px;background:${member.color};box-shadow:0 4px 12px rgba(0,0,0,0.28);${
            isFollowed ? 'outline:3px solid #F5C400;' : ''
          }">
            ${avatarHtml}
            <span style="position:absolute;right:-6px;bottom:-4px;background:#fff;border-radius:9999px;width:20px;height:20px;display:flex;align-items:center;justify-content:center;font-size:11px;box-shadow:0 1px 4px rgba(0,0,0,0.25);">${emoji}</span>
            <span style="position:absolute;left:-2px;top:-2px;width:11px;height:11px;border-radius:9999px;border:2px solid #fff;background:${
              isLive ? '#10B981' : '#F59E0B'
            };"></span>
          </div>
          <div style="margin-top:3px;background:${
            isMe ? '#054722' : '#ffffff'
          };color:${isMe ? '#ffffff' : '#111E16'};padding:2px 7px;border-radius:9999px;font-size:10px;font-weight:800;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,0.18);border:1px solid ${
        member.color
      };">
            ${safeName}${!isLive ? ' • !' : ''}
          </div>
        </div>
      `;

      const icon = L.divIcon({
        className: 'tdl-friend-marker',
        html,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([loc.latitude, loc.longitude], {
        icon,
        zIndexOffset: isMe ? 500 : isFollowed ? 800 : 300,
      });
      marker.on('click', (e) => {
        L.DomEvent.stopPropagation(e);
        setSelectedUid(uid);
      });
      marker.addTo(layer);
    });
  }, [group, locations, firebaseUser?.uid, followingUid, nowTick]);

  // Center map on followed friend automatically as they move
  useEffect(() => {
    if (!followingUid || !mapRef.current) return;
    const targetLoc = locations[followingUid];
    if (!targetLoc) return;
    mapRef.current.panTo([targetLoc.latitude, targetLoc.longitude], { animate: true });
  }, [followingUid, locations]);

  // Render Shared Destination Marker & Route Guide Line
  useEffect(() => {
    const dLayer = destLayerRef.current;
    const rLayer = routeLayerRef.current;
    if (!dLayer || !rLayer) return;
    dLayer.clearLayers();
    rLayer.clearLayers();

    if (!group?.destination) return;
    const dest = group.destination;
    const destIcon = L.divIcon({
      className: 'tdl-pin-wrapper',
      html: `<div class="tdl-pin selected" style="width:38px;height:38px;background:#054722;color:#F5C400;font-size:16px;font-weight:900;">★</div>`,
      iconSize: [38, 38],
      iconAnchor: [19, 19],
    });
    L.marker([dest.latitude, dest.longitude], { icon: destIcon })
      .bindTooltip(lang === 'km' ? dest.nameKm : dest.nameEn, { direction: 'top', offset: [0, -18] })
      .addTo(dLayer);

    if (myLiveLocation) {
      L.polyline(
        [
          [myLiveLocation.latitude, myLiveLocation.longitude],
          [dest.latitude, dest.longitude],
        ],
        { color: '#054722', weight: 3.5, dashArray: '8, 8', opacity: 0.85 }
      ).addTo(rLayer);
    }
  }, [group?.destination, myLiveLocation, lang]);

  const selectedMember = selectedUid && group ? group.members[selectedUid] : undefined;
  const selectedLocation = selectedUid ? locations[selectedUid] : undefined;

  const distanceToSelectedKm = useMemo(() => {
    if (!myLiveLocation || !selectedLocation || selectedUid === firebaseUser?.uid) return null;
    return haversineDistanceKm(
      { latitude: myLiveLocation.latitude, longitude: myLiveLocation.longitude },
      { latitude: selectedLocation.latitude, longitude: selectedLocation.longitude }
    );
  }, [myLiveLocation, selectedLocation, selectedUid, firebaseUser?.uid]);

  const handleVehicleChange = async (v: VehicleType) => {
    if (!group || !firebaseUser) return;
    await updateMemberVehicle(group, firebaseUser.uid, v);
    setShowVehicleModal(false);
    showToast(
      lang === 'km'
        ? `បានផ្លាស់ប្តូរមធ្យោបាយទៅ ${VEHICLE_META[v].labelKm}`
        : `Vehicle switched to ${VEHICLE_META[v].labelEn}`
    );
  };

  const handleFitAllFriends = () => {
    const map = mapRef.current;
    if (!map) return;
    const pts: [number, number][] = Object.values(locations).map((l) => [l.latitude, l.longitude]);
    if (group?.destination) {
      pts.push([group.destination.latitude, group.destination.longitude]);
    }
    if (pts.length === 0) return;
    setFollowingUid(null);
    if (pts.length === 1) {
      map.flyTo(pts[0], 14, { duration: 0.5 });
    } else {
      map.fitBounds(L.latLngBounds(pts), { padding: [60, 60] });
    }
  };

  if (loading) {
    return (
      <AppShell hideFooter>
        <div className="flex h-[70vh] items-center justify-center text-xs font-bold text-[#6C8073]">
          {lang === 'km' ? 'កំពុងផ្ទុកផែនទីក្រុម...' : 'Loading live group map...'}
        </div>
      </AppShell>
    );
  }

  if (!group) {
    return (
      <AppShell>
        <div className="mx-auto max-w-md px-4 py-12 text-center">
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-600" />
          <h1 className="mt-3 text-lg font-extrabold text-[#111E16]">
            {lang === 'km' ? 'មិនអាចចូលប្រើក្រុមនេះបានទេ' : 'Group unavailable or access denied'}
          </h1>
          <Link
            to="/friends"
            className="mt-4 inline-flex min-h-[42px] items-center rounded-xl bg-[#054722] px-5 text-xs font-bold text-white"
          >
            {lang === 'km' ? 'ត្រឡប់ទៅ Live Friends' : 'Back to Live Friends'}
          </Link>
        </div>
      </AppShell>
    );
  }

  if (group.status === 'ended') {
    return (
      <AppShell>
        <div className="mx-auto max-w-md px-4 py-12 text-center">
          <ShieldCheck className="mx-auto h-11 w-11 text-[#054722]" />
          <h1 className="mt-3 text-xl font-extrabold text-[#111E16]">{group.name}</h1>
          <p className="mt-1.5 text-xs text-[#6C8073]">
            {lang === 'km'
              ? 'ដំណើរនេះត្រូវបានបញ្ចប់ ហើយទិន្នន័យទីតាំងផ្ទាល់ទាំងអស់ត្រូវបានលុបដោយស្វ័យប្រវត្តិ។'
              : 'This trip has ended and all temporary live location records have been deleted.'}
          </p>
          <Link
            to="/friends"
            className="mt-5 inline-flex min-h-[44px] items-center rounded-xl bg-[#054722] px-5 text-xs font-bold text-white"
          >
            {lang === 'km' ? 'ត្រឡប់ទៅ Live Friends' : 'Back to Live Friends'}
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell hideFooter fullBleed>
      <div className="relative flex h-[calc(100dvh-66px)] w-full flex-col overflow-hidden bg-[#FAF9F5] lg:h-[calc(100vh-64px)]">
        {/* Top Floating Bar */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-[450] flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5">
            <Link
              to="/friends"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#054722] shadow-md ring-1 ring-[#E6E0D0]"
              aria-label="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="max-w-[175px] rounded-xl bg-white px-3 py-1.5 shadow-md ring-1 ring-[#E6E0D0] sm:max-w-xs">
              <div className="truncate text-xs font-extrabold text-[#111E16]">{group.name}</div>
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#6C8073]">
                <Users className="h-3 w-3 text-[#054722]" />
                <span>
                  {group.memberIds.length}/{group.maxMembers}
                </span>
                {sharing.isSharing && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-1.5 py-0.2 text-[9px] font-extrabold text-rose-700">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-rose-600" />
                    LIVE
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <Link
              to={`/friends/${group.id}/invite`}
              className="relative flex h-10 items-center gap-1 rounded-xl bg-white px-2.5 text-xs font-bold text-[#054722] shadow-md ring-1 ring-[#E6E0D0]"
              title={lang === 'km' ? 'អញ្ជើញមិត្តភក្តិ' : 'Invite'}
            >
              <QrCode className="h-4 w-4" />
              <span className="hidden sm:inline">{lang === 'km' ? 'អញ្ជើញ' : 'Invite'}</span>
              {pendingRequests.length > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-[10px] font-extrabold text-white">
                  {pendingRequests.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={handleFitAllFriends}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#054722] shadow-md ring-1 ring-[#E6E0D0]"
              title={lang === 'km' ? 'មើលមិត្តភក្តិទាំងអស់' : 'Fit all friends'}
            >
              <Crosshair className="h-4 w-4" />
            </button>

            <Link
              to={`/friends/${group.id}/settings`}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#054722] shadow-md ring-1 ring-[#E6E0D0]"
              title={lang === 'km' ? 'ការកំណត់ក្រុម' : 'Group Settings'}
            >
              <Settings className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Offline / GPS Error Banner */}
        {(!isOnline || sharing.gpsError) && (
          <div className="pointer-events-auto absolute inset-x-3 top-16 z-[440] mx-auto max-w-md rounded-2xl bg-amber-50 px-3.5 py-2 text-[11px] font-bold text-amber-950 shadow-md ring-1 ring-amber-300">
            <div className="flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                {!isOnline
                  ? lang === 'km'
                    ? 'គ្មានអ៊ីនធឺណិត — កំពុងបង្ហាញទីតាំងចុងក្រោយដែលស្គាល់ (មិនមែនផ្ទាល់ទេ)។ នឹងសមកាលកម្មពេលមានអ៊ីនធឺណិតវិញ។'
                    : 'Offline — showing last known positions (not live). Updates will sync when back online.'
                  : sharing.gpsError === 'PERMISSION_DENIED'
                  ? lang === 'km'
                    ? 'សិទ្ធិ GPS ត្រូវបានបដិសេធ។ សូមបើក Location ក្នុងកម្មវិធីរុករក។'
                    : 'GPS permission denied. Enable location access in your browser.'
                  : lang === 'km'
                  ? 'សញ្ញា GPS ខ្សោយ — កំពុងព្យាយាមភ្ជាប់ឡើងវិញ...'
                  : 'Weak GPS signal — retrying...'}
              </span>
            </div>
          </div>
        )}

        {/* Map Canvas */}
        <div ref={mapContainerRef} className="h-full w-full flex-1" />

        {/* Selected Friend Info Card (on clicking any friend marker) */}
        {selectedMember && selectedLocation && (
          <div className="pointer-events-auto absolute inset-x-3 bottom-44 z-[460] mx-auto max-w-md rounded-3xl bg-white p-4 shadow-2xl ring-1 ring-[#E6E0D0]">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                {selectedMember.photoURL ? (
                  <img
                    src={selectedMember.photoURL}
                    alt={selectedMember.displayName}
                    className="h-12 w-12 rounded-full object-cover ring-2"
                    style={{ borderColor: selectedMember.color }}
                  />
                ) : (
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-full text-base font-extrabold text-white"
                    style={{ backgroundColor: selectedMember.color }}
                  >
                    {selectedMember.displayName.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="truncate text-sm font-extrabold text-[#111E16]">
                      {selectedMember.displayName}
                    </h3>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9px] font-extrabold ${
                        isLocationCurrentlyLive(selectedLocation, nowTick)
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {isLocationCurrentlyLive(selectedLocation, nowTick)
                        ? 'LIVE'
                        : lang === 'km'
                        ? 'ទីតាំងចុងក្រោយ'
                        : 'Last seen'}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-[#43564A]">
                    {VEHICLE_META[selectedLocation.vehicle]?.emoji}{' '}
                    {getVehicleLabel(selectedLocation.vehicle, lang)} •{' '}
                    {formatRelativeTime(selectedLocation.updatedAt, lang)}
                  </div>
                  {distanceToSelectedKm != null && (
                    <div className="mt-0.5 text-[11px] font-bold text-[#054722]">
                      {lang === 'km' ? 'ចម្ងាយពីអ្នក៖' : 'Distance from you:'}{' '}
                      {formatDistance(distanceToSelectedKm, lang)}
                    </div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUid(null)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF9F5] text-[#6C8073]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = followingUid === selectedMember.uid ? null : selectedMember.uid;
                  setFollowingUid(next);
                  if (next && mapRef.current) {
                    mapRef.current.flyTo([selectedLocation.latitude, selectedLocation.longitude], 15, {
                      duration: 0.6,
                    });
                  }
                }}
                className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold ${
                  followingUid === selectedMember.uid
                    ? 'bg-[#F5C400] text-[#022B13]'
                    : 'bg-[#054722] text-white'
                }`}
              >
                <Crosshair className="h-3.5 w-3.5" />
                <span>
                  {followingUid === selectedMember.uid
                    ? lang === 'km'
                      ? 'កំពុងតាមដាន'
                      : 'Following'
                    : lang === 'km'
                    ? 'តាមដានមិត្តភក្តិ'
                    : 'Follow Friend'}
                </span>
              </button>
              <Link
                to={`/friends/${group.id}/members/${selectedMember.uid}`}
                className="flex min-h-[40px] items-center justify-center rounded-xl bg-[#FAF9F5] text-xs font-bold text-[#054722] ring-1 ring-[#E6E0D0]"
              >
                {lang === 'km' ? 'ព័ត៌មានលម្អិត' : 'Member Details'}
              </Link>
            </div>
          </div>
        )}

        {/* Bottom Control Sheet */}
        <div className="pointer-events-auto absolute inset-x-3 bottom-3 z-[450] mx-auto max-w-xl rounded-3xl bg-white p-3.5 shadow-2xl ring-1 ring-[#E6E0D0]">
          {/* Shared Destination Row */}
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#FAF9F5] px-3 py-2 ring-1 ring-[#E6E0D0]">
            <button
              type="button"
              onClick={() => setShowDestModal(true)}
              className="flex min-w-0 flex-1 items-center gap-2 text-left"
            >
              <MapPin className="h-4 w-4 shrink-0 text-[#054722]" />
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase text-[#6C8073]">
                  {lang === 'km' ? 'គោលដៅរួម' : 'Shared Destination'}
                </div>
                <div className="truncate text-xs font-extrabold text-[#111E16]">
                  {group.destination
                    ? lang === 'km'
                      ? group.destination.nameKm
                      : group.destination.nameEn
                    : lang === 'km'
                    ? 'ចុចដើម្បីជ្រើសរើសគោលដៅ...'
                    : 'Tap to set shared destination...'}
                </div>
              </div>
            </button>

            {group.destination && (
              <div className="flex shrink-0 items-center gap-1.5">
                <Link
                  to={
                    group.destination.destinationId
                      ? `/navigate/${
                          destinations.find((d) => d.id === group.destination?.destinationId)
                            ?.slug || ''
                        }?lat=${group.destination.latitude}&lng=${
                          group.destination.longitude
                        }&name=${encodeURIComponent(
                          lang === 'km' ? group.destination.nameKm : group.destination.nameEn
                        )}`
                      : `/navigate?lat=${group.destination.latitude}&lng=${
                          group.destination.longitude
                        }&name=${encodeURIComponent(
                          lang === 'km' ? group.destination.nameKm : group.destination.nameEn
                        )}`
                  }
                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#054722] px-2.5 text-[11px] font-extrabold text-white"
                >
                  <Navigation className="h-3 w-3 text-[#F5C400]" />
                  <span>{lang === 'km' ? 'បង្ហាញផ្លូវ' : 'Go Direct'}</span>
                </Link>
                {isOnline && (
                  <a
                    href={getGoogleMapsDirectionsUrl(
                      {
                        latitude: group.destination.latitude,
                        longitude: group.destination.longitude,
                      },
                      myLiveLocation
                        ? {
                            latitude: myLiveLocation.latitude,
                            longitude: myLiveLocation.longitude,
                          }
                        : null
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#F5C400] px-2 text-[11px] font-extrabold text-[#022B13]"
                    title="Google Maps"
                  >
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {group.destination.destinationId && (
                  <Link
                    to={`/offline/navigate?dest=${group.destination.destinationId}`}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#FAF9F5] px-2 text-[11px] font-bold text-[#054722] ring-1 ring-[#E6E0D0]"
                    title={lang === 'km' ? 'រុករកអហ្វឡាញ' : 'Offline Nav'}
                  >
                    <Compass className="h-3 w-3" />
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Friends Quick Strip (with distance) */}
          <div className="no-scrollbar mt-2.5 flex gap-2 overflow-x-auto pb-0.5">
            {group.memberIds.map((uid) => {
              const m = group.members[uid];
              if (!m) return null;
              const loc = locations[uid];
              const isLive = isLocationCurrentlyLive(loc, nowTick);
              const dist =
                myLiveLocation && loc && uid !== firebaseUser?.uid
                  ? haversineDistanceKm(
                      { latitude: myLiveLocation.latitude, longitude: myLiveLocation.longitude },
                      { latitude: loc.latitude, longitude: loc.longitude }
                    )
                  : null;
              return (
                <button
                  key={uid}
                  type="button"
                  onClick={() => {
                    setSelectedUid(uid);
                    if (loc && mapRef.current) {
                      setFollowingUid(uid);
                      mapRef.current.flyTo([loc.latitude, loc.longitude], 15, { duration: 0.5 });
                    }
                  }}
                  className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 transition ${
                    followingUid === uid
                      ? 'bg-[#E5F3EA] text-[#054722] ring-[#054722]'
                      : 'bg-white text-[#111E16] ring-[#E6E0D0]'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: isLive ? '#10B981' : loc ? '#F59E0B' : '#9CA3AF' }}
                  />
                  <span>{VEHICLE_META[m.vehicle]?.emoji}</span>
                  <span className="max-w-[76px] truncate">{m.displayName}</span>
                  {dist != null && (
                    <span className="text-[10px] text-[#054722]">
                      • {formatDistance(dist, lang)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Primary Opt-in Share / Stop Sharing + Vehicle Picker */}
          <div className="mt-2.5 flex items-center gap-2">
            {sharing.isSharing ? (
              <button
                type="button"
                onClick={sharing.stopSharing}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-rose-700"
              >
                <Square className="h-3.5 w-3.5 fill-white" />
                <span>{lang === 'km' ? 'ឈប់ចែករំលែកទីតាំង (LIVE)' : 'Stop Sharing Location (LIVE)'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowConsentModal(true)}
                className="flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#054722] px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#0A5E2E]"
              >
                <Radio className="h-4 w-4 text-[#F5C400]" />
                <span>{lang === 'km' ? 'ចាប់ផ្តើមចែករំលែកទីតាំងផ្ទាល់' : 'Start Sharing Live Location'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowVehicleModal(true)}
              className="flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-[#FAF9F5] px-3 text-xs font-bold text-[#054722] ring-1 ring-[#E6E0D0]"
              title={lang === 'km' ? 'ប្តូរមធ្យោបាយ' : 'Change vehicle'}
            >
              <span className="text-base">{VEHICLE_META[myVehicle].emoji}</span>
              <span className="hidden sm:inline">{getVehicleLabel(myVehicle, lang)}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Explicit Location-Sharing Consent Modal */}
      {showConsentModal && (
        <div className="fixed inset-0 z-[500] flex items-end justify-center bg-black/60 p-3 sm:items-center">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-center gap-2 text-[#054722]">
              <ShieldCheck className="h-6 w-6" />
              <h2 className="text-base font-extrabold text-[#111E16]">
                {lang === 'km' ? 'អនុញ្ញាតចែករំលែកទីតាំងផ្ទាល់?' : 'Enable Live Location Sharing?'}
              </h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#43564A]">
              {lang === 'km'
                ? `ទីតាំង GPS របស់អ្នកនឹងត្រូវបង្ហាញតែចំពោះសមាជិកក្រុម «${group.name}» ប៉ុណ្ណោះ។ អ្នកអាចចុច «ឈប់ចែករំលែក» បានគ្រប់ពេល។`
                : `Your live GPS position will only be visible to approved members of "${group.name}". You can tap "Stop Sharing" at any time.`}
            </p>
            <p className="mt-2 rounded-xl bg-[#FAF9F5] p-2.5 text-[11px] text-[#6C8073] ring-1 ring-[#E6E0D0]">
              {lang === 'km'
                ? 'ចំណាំ៖ ការធ្វើបច្ចុប្បន្នភាព GPS ដំណើរការពេលបើកកម្មវិធីលើអេក្រង់ (Foreground) ហើយបន្ថយល្បឿនដោយស្វ័យប្រវត្តិពេលអ្នកឈប់នៅមួយកន្លែងដើម្បីសន្សំថ្ម។'
                : 'Note: GPS updates run reliably in the foreground and automatically slow down when stationary to save battery.'}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setShowConsentModal(false)}
                className="min-h-[44px] rounded-xl bg-[#FAF9F5] text-xs font-bold text-[#43564A] ring-1 ring-[#E6E0D0]"
              >
                {lang === 'km' ? 'បោះបង់' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowConsentModal(false);
                  sharing.startSharing();
                }}
                className="min-h-[44px] rounded-xl bg-[#054722] text-xs font-extrabold text-white"
              >
                {lang === 'km' ? 'យល់ព្រម & ចែករំលែក' : 'Allow & Go LIVE'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Change Vehicle Modal */}
      {showVehicleModal && (
        <div className="fixed inset-0 z-[500] flex items-end justify-center bg-black/60 p-3 sm:items-center">
          <div className="w-full max-w-md rounded-3xl bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#111E16]">
                {lang === 'km' ? 'ជ្រើសរើសមធ្យោបាយធ្វើដំណើរ' : 'Select Your Vehicle'}
              </h2>
              <button
                type="button"
                onClick={() => setShowVehicleModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF9F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <VehicleSelector value={myVehicle} onChange={handleVehicleChange} lang={lang} />
          </div>
        </div>
      )}

      {/* Shared Destination Picker Modal */}
      {showDestModal && (
        <div className="fixed inset-0 z-[500] flex items-end justify-center bg-black/60 p-3 sm:items-center">
          <div className="max-h-[80vh] w-full max-w-md overflow-y-auto rounded-3xl bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#111E16]">
                {lang === 'km' ? 'កំណត់គោលដៅរួមសម្រាប់ក្រុម' : 'Set Shared Destination'}
              </h2>
              <button
                type="button"
                onClick={() => setShowDestModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF9F5]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2">
              {group.destination && (
                <button
                  type="button"
                  onClick={async () => {
                    await setGroupDestination(group.id, null);
                    setShowDestModal(false);
                    showToast(lang === 'km' ? 'បានដកគោលដៅចេញ' : 'Destination cleared');
                  }}
                  className="w-full rounded-xl bg-rose-50 px-3 py-2.5 text-left text-xs font-bold text-rose-700"
                >
                  {lang === 'km' ? '✕ ដកគោលដៅបច្ចុប្បន្នចេញ' : '✕ Clear current destination'}
                </button>
              )}
              {destinations.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={async () => {
                    await setGroupDestination(group.id, {
                      destinationId: d.id,
                      nameKm: d.name.km,
                      nameEn: d.name.en,
                      latitude: d.location.latitude,
                      longitude: d.location.longitude,
                      address: d.location.address,
                    });
                    setShowDestModal(false);
                    showToast(
                      lang === 'km'
                        ? `បានកំណត់គោលដៅរួម៖ ${pickLocalized(d.name, lang)}`
                        : `Shared destination set: ${pickLocalized(d.name, lang)}`
                    );
                  }}
                  className="flex w-full items-center justify-between gap-2 rounded-2xl bg-[#FAF9F5] p-3 text-left ring-1 ring-[#E6E0D0] transition hover:bg-[#E5F3EA]"
                >
                  <div className="min-w-0">
                    <div className="truncate text-xs font-extrabold text-[#111E16]">
                      {pickLocalized(d.name, lang)}
                    </div>
                    <div className="truncate text-[11px] text-[#6C8073]">{d.location.address}</div>
                  </div>
                  <MapPin className="h-4 w-4 shrink-0 text-[#054722]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
