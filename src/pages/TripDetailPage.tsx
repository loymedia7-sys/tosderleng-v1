import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Navigation, Route, Share2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { MiniLocationMap } from '../components/map/MiniLocationMap';
import { getOptimizedImageUrl } from '../lib/cloudinary';
import { BATTAMBANG_CENTER, getGoogleMapsDirectionsUrl } from '../lib/geo';
import { pickLocalized, t } from '../lib/i18n';
import { fetchUserItineraries } from '../services/firestoreService';
import type { Itinerary } from '../types';

export const TripDetailPage: React.FC = () => {
  const { slug } = useParams();
  const { lang, itineraries, destinations, firebaseUser, showToast } = useApp();
  const [userTrip, setUserTrip] = useState<Itinerary | null>(null);

  const publicTrip = itineraries.find((i) => i.slug === slug);

  useEffect(() => {
    if (publicTrip || !firebaseUser) return;
    fetchUserItineraries(firebaseUser.uid)
      .then((list) => {
        const match = list.find((i) => i.slug === slug);
        if (match) setUserTrip(match);
      })
      .catch(() => {});
  }, [publicTrip, firebaseUser, slug]);

  const trip = publicTrip || userTrip;

  if (!trip) {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl px-4 py-16 text-center">
          <h1 className="text-xl font-bold">
            {lang === 'km' ? 'រកមិនឃើញផែនការដំណើរនេះទេ' : 'Itinerary not found'}
          </h1>
          <Link to="/trips" className="mt-4 inline-block text-sm font-bold text-[#054722] underline">
            {t('navTrips', lang)}
          </Link>
        </div>
      </AppShell>
    );
  }

  const orderedStops = [...trip.stops]
    .sort((a, b) => a.order - b.order)
    .map((s) => ({
      stop: s,
      dest: destinations.find((d) => d.id === s.destinationId),
    }))
    .filter((item): item is { stop: typeof item.stop; dest: NonNullable<typeof item.dest> } =>
      Boolean(item.dest)
    );

  const handleShare = async () => {
    await navigator.clipboard?.writeText(window.location.href);
    showToast(t('copied', lang));
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 lg:px-6">
        <div className="flex items-center justify-between">
          <Link
            to="/trips"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#054722]"
          >
            <ArrowLeft className="h-4 w-4" /> {t('navTrips', lang)}
          </Link>
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-bold text-[#054722] ring-1 ring-[#E6E0D0]"
          >
            <Share2 className="h-4 w-4" /> {t('share', lang)}
          </button>
        </div>

        <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
          <h1 className="text-2xl font-extrabold text-[#111E16] sm:text-3xl">
            {pickLocalized(trip.title, lang)}
          </h1>
          <p className="mt-2 text-sm text-[#43564A]">{pickLocalized(trip.description, lang)}</p>

          <div className="mt-4 flex flex-wrap gap-3 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E5F3EA] px-3 py-1 text-[#054722]">
              <Route className="h-4 w-4" /> {trip.stops.length} {t('stops', lang)} • ~
              {trip.estimatedDistanceKm} km
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF6D6] px-3 py-1 text-[#022B13]">
              <Clock className="h-4 w-4" /> ~{trip.estimatedDurationHours} {t('hours', lang)}
            </span>
          </div>

          <div className="mt-5">
            <MiniLocationMap
              center={orderedStops[0]?.dest.location || BATTAMBANG_CENTER}
              zoom={11}
              drawRoutePolyline
              heightClass="h-80"
              markers={orderedStops.map(({ dest }, i) => ({
                id: dest.id,
                label: `${i + 1}. ${pickLocalized(dest.name, lang)}`,
                latitude: dest.location.latitude,
                longitude: dest.location.longitude,
                kind: 'stop',
                order: i + 1,
              }))}
            />
          </div>
        </div>

        {/* Ordered Stop Cards */}
        <div className="space-y-3.5">
          {orderedStops.map(({ stop, dest }, i) => (
            <div
              key={dest.id}
              className="flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0] sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#054722] text-sm font-extrabold text-[#F5C400]">
                  {i + 1}
                </span>
                <img
                  src={getOptimizedImageUrl(dest.coverImage, { width: 240 })}
                  alt={pickLocalized(dest.name, lang)}
                  className="h-20 w-24 shrink-0 rounded-xl object-cover"
                />
              </div>
              <div className="min-w-0 flex-1">
                <Link
                  to={`/places/${dest.slug}`}
                  className="text-base font-extrabold text-[#111E16] hover:text-[#054722]"
                >
                  {pickLocalized(dest.name, lang)}
                </Link>
                {stop.note && <p className="mt-0.5 text-xs font-medium text-[#054722]">{stop.note}</p>}
                <p className="mt-1 line-clamp-2 text-xs text-[#6C8073]">
                  {pickLocalized(dest.description, lang)}
                </p>
              </div>
              <a
                href={getGoogleMapsDirectionsUrl(dest.location)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#054722] px-4 text-xs font-bold text-white"
              >
                <Navigation className="h-4 w-4 text-[#F5C400]" />
                {t('directions', lang)}
              </a>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
};
