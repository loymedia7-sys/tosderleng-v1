import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  Clock,
  Plus,
  Route,
  Save,
  Share2,
  Trash2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { MiniLocationMap } from '../components/map/MiniLocationMap';
import { getOptimizedImageUrl } from '../lib/cloudinary';
import { BATTAMBANG_CENTER, estimateRouteSummary } from '../lib/geo';
import { pickLocalized, t } from '../lib/i18n';
import { fetchUserItineraries, saveUserItinerary, deleteItineraryInDb } from '../services/firestoreService';
import type { Itinerary } from '../types';

export const TripsPage: React.FC = () => {
  const { lang, destinations, itineraries, firebaseUser, signIn, showToast } = useApp();

  const [myTrips, setMyTrips] = useState<Itinerary[]>([]);
  const [title, setTitle] = useState('');
  const [travelDate, setTravelDate] = useState('');
  const [selectedStopIds, setSelectedStopIds] = useState<string[]>([
    'colonial-quarter',
    'wat-banan',
    'phnom-sampeau',
  ]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!firebaseUser) {
      setMyTrips([]);
      return;
    }
    fetchUserItineraries(firebaseUser.uid).then(setMyTrips).catch(() => {});
  }, [firebaseUser]);

  const selectedDestinations = useMemo(
    () =>
      selectedStopIds
        .map((id) => destinations.find((d) => d.id === id))
        .filter((d): d is NonNullable<typeof d> => Boolean(d)),
    [selectedStopIds, destinations]
  );

  const routeSummary = useMemo(
    () => estimateRouteSummary(selectedDestinations.map((d) => d.location)),
    [selectedDestinations]
  );

  const moveStop = (index: number, delta: -1 | 1) => {
    const next = [...selectedStopIds];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setSelectedStopIds(next);
  };

  const addStop = (destId: string) => {
    if (selectedStopIds.includes(destId)) return;
    setSelectedStopIds((prev) => [...prev, destId]);
  };

  const removeStop = (destId: string) => {
    setSelectedStopIds((prev) => prev.filter((id) => id !== destId));
  };

  const handleSaveTrip = async () => {
    if (selectedDestinations.length === 0) return;
    let user = firebaseUser;
    if (!user) {
      user = await signIn();
      if (!user) return;
    }
    setSaving(true);
    try {
      const tripTitle =
        title.trim() ||
        (lang === 'km' ? 'ដំណើរកម្សាន្តបាត់ដំបងរបស់ខ្ញុំ' : 'My Battambang Trip');
      const slug = `trip-${Date.now().toString(36)}`;
      await saveUserItinerary({
        slug,
        ownerId: user.uid,
        title: { km: tripTitle, en: tripTitle },
        description: {
          km: `${selectedDestinations.length} ទីតាំង • ~${routeSummary.distanceKm} គ.ម.`,
          en: `${selectedDestinations.length} stops • ~${routeSummary.distanceKm} km`,
        },
        coverImage: selectedDestinations[0].coverImage,
        travelDate: travelDate || undefined,
        stops: selectedDestinations.map((d, idx) => ({
          destinationId: d.id,
          order: idx + 1,
        })),
        estimatedDistanceKm: routeSummary.distanceKm,
        estimatedDurationHours: Math.max(
          1,
          Math.round(
            (routeSummary.driveMinutes +
              selectedDestinations.reduce(
                (acc, d) => acc + (d.visitorInfo.estimatedVisitMinutes || 60),
                0
              )) /
              60
          )
        ),
        isCurated: false,
        isPublic: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      const updated = await fetchUserItineraries(user.uid);
      setMyTrips(updated);
      setTitle('');
      showToast(lang === 'km' ? 'បានរក្សាទុកផែនការដំណើរ!' : 'Trip saved to your profile!');
    } finally {
      setSaving(false);
    }
  };

  const handleShareDraft = async () => {
    const names = selectedDestinations.map((d, i) => `${i + 1}. ${pickLocalized(d.name, lang)}`);
    const text = `តោះដើរលេង TosDerLeng Trip (~${routeSummary.distanceKm} km):\n${names.join('\n')}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'TosDerLeng Battambang Trip', text, url: window.location.href });
        return;
      } catch {
        // fallback
      }
    }
    await navigator.clipboard?.writeText(text);
    showToast(t('copied', lang));
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 lg:px-6">
        <div>
          <h1 className="text-2xl font-extrabold text-[#111E16]">{t('navTrips', lang)}</h1>
          <p className="mt-1 text-xs text-[#6C8073]">
            {lang === 'km'
              ? 'ជ្រើសរើសផែនការដំណើរណែនាំ ឬរៀបចំផែនការដំណើរដោយខ្លួនឯងនៅបាត់ដំបង'
              : 'Browse curated Battambang routes or build your own multi-stop itinerary on the map.'}
          </p>
        </div>

        {/* Interactive Trip Builder (No login required to build!) */}
        <section className="grid gap-5 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0] sm:gap-6 sm:p-5 lg:grid-cols-2">
          <div className="min-w-0 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-[#054722]">
                {lang === 'km' ? 'បង្កើតផែនការដំណើររបស់អ្នក' : 'Build Your Custom Trip'}
              </h2>
              <span className="rounded-full bg-[#FEF6D6] px-2.5 py-0.5 text-xs font-bold text-[#022B13]">
                {selectedDestinations.length} {t('stops', lang)}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={lang === 'km' ? 'ឈ្មោះដំណើរកម្សាន្ត...' : 'Trip title...'}
                className="h-11 rounded-xl bg-[#FAF9F5] px-3.5 text-sm ring-1 ring-[#E6E0D0]"
              />
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C8073]" />
                <input
                  type="date"
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  className="h-11 w-full rounded-xl bg-[#FAF9F5] pl-9 pr-3 text-sm ring-1 ring-[#E6E0D0]"
                />
              </div>
            </div>

            {/* Selected Stops List */}
            <div className="space-y-2">
              {selectedDestinations.map((dest, idx) => (
                <div
                  key={dest.id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF9F5] p-2.5 ring-1 ring-[#E6E0D0]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#054722] text-xs font-extrabold text-[#F5C400]">
                      {idx + 1}
                    </span>
                    <span className="truncate text-sm font-bold text-[#111E16]">
                      {pickLocalized(dest.name, lang)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => moveStop(idx, -1)}
                      disabled={idx === 0}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#43564A] ring-1 ring-[#E6E0D0] disabled:opacity-30"
                      aria-label="Move up"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveStop(idx, 1)}
                      disabled={idx === selectedDestinations.length - 1}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-[#43564A] ring-1 ring-[#E6E0D0] disabled:opacity-30"
                      aria-label="Move down"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeStop(dest.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-rose-600 ring-1 ring-[#E6E0D0]"
                      aria-label="Remove stop"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Add Destination Picker */}
            <div>
              <label className="text-xs font-bold text-[#6C8073]">
                {lang === 'km' ? 'បន្ថែមទីកន្លែងទៅក្នុងដំណើរ' : 'Add a stop'}
              </label>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {destinations
                  .filter((d) => !selectedStopIds.includes(d.id))
                  .map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => addStop(d.id)}
                      className="inline-flex items-center gap-1 rounded-full bg-[#F2F9F4] px-3 py-1.5 text-xs font-semibold text-[#054722] ring-1 ring-[#054722]/20 hover:bg-[#E5F3EA]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      {pickLocalized(d.name, lang)}
                    </button>
                  ))}
              </div>
            </div>

            {/* Route Summary & Save Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#054722] p-4 text-white">
              <div className="flex items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1 font-bold">
                  <Route className="h-4 w-4 text-[#F5C400]" /> ~{routeSummary.distanceKm} km
                </span>
                <span className="inline-flex items-center gap-1 font-bold">
                  <Clock className="h-4 w-4 text-[#F5C400]" /> ~{routeSummary.driveMinutes}{' '}
                  {lang === 'km' ? 'នាទីបើកបរ' : 'min drive'}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleShareDraft}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/15 px-3 text-xs font-bold text-white"
                >
                  <Share2 className="h-3.5 w-3.5" /> {t('share', lang)}
                </button>
                <button
                  type="button"
                  disabled={saving || selectedDestinations.length === 0}
                  onClick={handleSaveTrip}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#F5C400] px-4 text-xs font-extrabold text-[#022B13] disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? '...' : lang === 'km' ? 'រក្សាទុកដំណើរ' : 'Save Trip'}
                </button>
              </div>
            </div>
          </div>

          {/* Live Route Map */}
          <div className="flex min-w-0 flex-col">
            <MiniLocationMap
              center={selectedDestinations[0]?.location || BATTAMBANG_CENTER}
              zoom={11}
              drawRoutePolyline
              heightClass="h-[340px] lg:h-full min-h-[340px]"
              markers={selectedDestinations.map((d, idx) => ({
                id: d.id,
                label: `${idx + 1}. ${pickLocalized(d.name, lang)}`,
                latitude: d.location.latitude,
                longitude: d.location.longitude,
                kind: 'stop',
                order: idx + 1,
              }))}
            />
          </div>
        </section>

        {/* User's Saved Trips */}
        {myTrips.length > 0 && (
          <section>
            <h2 className="mb-3 text-lg font-extrabold text-[#111E16] sm:text-xl">
              {lang === 'km' ? 'ផែនការដំណើរដែលអ្នកបានរក្សាទុក' : 'Your Saved Trips'}
            </h2>
            <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3">
              {myTrips.map((trip) => (
                <div
                  key={trip.id}
                  className="flex h-full min-w-0 flex-col justify-between rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-[#E6E0D0] sm:p-4"
                >
                  <div className="min-w-0">
                    <div className="line-clamp-2 text-sm font-extrabold text-[#111E16] sm:text-base">
                      {pickLocalized(trip.title, lang)}
                    </div>
                    <div className="mt-1 text-[11px] text-[#6C8073] sm:text-xs">
                      {trip.stops.length} {t('stops', lang)} • ~{trip.estimatedDistanceKm} km
                      {trip.travelDate ? ` • ${trip.travelDate}` : ''}
                    </div>
                  </div>
                  <div className="mt-3.5 flex items-center justify-between gap-2">
                    <Link
                      to={`/trips/${trip.slug}`}
                      className="truncate text-xs font-bold text-[#054722] underline"
                    >
                      {lang === 'km' ? 'មើលផែនទីផ្លូវ' : 'Open route'}
                    </Link>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteItineraryInDb(trip.id);
                        setMyTrips((prev) => prev.filter((x) => x.id !== trip.id));
                      }}
                      className="shrink-0 text-xs font-semibold text-rose-600"
                    >
                      {lang === 'km' ? 'លុប' : 'Delete'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Curated Battambang Itineraries */}
        <section>
          <h2 className="mb-3.5 text-lg font-extrabold text-[#111E16] sm:mb-4 sm:text-xl">
            {t('suggestedItineraries', lang)}
          </h2>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3">
            {itineraries.map((trip) => (
              <Link
                key={trip.id}
                to={`/trips/${trip.slug}`}
                className="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-[#E6E0D0]/80 transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-[#054722] sm:aspect-auto sm:h-44">
                  <img
                    src={getOptimizedImageUrl(trip.coverImage, { width: 700 })}
                    alt={pickLocalized(trip.title, lang)}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                  <div className="absolute bottom-2 left-2 right-2 text-white sm:bottom-3 sm:left-3 sm:right-3">
                    <div className="flex flex-wrap items-center gap-1 text-[10px] font-bold text-[#F5C400] sm:gap-1.5 sm:text-[11px]">
                      <span>{trip.stops.length} {t('stops', lang)}</span>
                      <span>•</span>
                      <span>{trip.estimatedDistanceKm} km</span>
                      <span className="hidden sm:inline">•</span>
                      <span className="hidden sm:inline">{trip.estimatedDurationHours} {t('hours', lang)}</span>
                    </div>
                    <h3 className="mt-0.5 line-clamp-2 text-xs font-extrabold leading-snug sm:line-clamp-1 sm:text-base">
                      {pickLocalized(trip.title, lang)}
                    </h3>
                  </div>
                </div>
                <div className="p-2.5 sm:p-4">
                  <p className="line-clamp-2 text-[11px] leading-relaxed text-[#6C8073] sm:text-xs">
                    {pickLocalized(trip.description, lang)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
};
