import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, MapPin, Navigation } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { MiniLocationMap } from '../components/map/MiniLocationMap';
import { getOptimizedImageUrl } from '../lib/cloudinary';
import { getGoogleMapsDirectionsUrl } from '../lib/geo';
import { pickLocalized, t } from '../lib/i18n';

export const ActivityDetailPage: React.FC = () => {
  const { slug } = useParams();
  const { lang, activities, destinations } = useApp();

  const activity = activities.find((a) => a.slug === slug);
  if (!activity) {
    return (
      <AppShell>
        <div className="mx-auto max-w-xl px-4 py-16 text-center">
          <h1 className="text-xl font-bold">
            {lang === 'km' ? 'រកមិនឃើញសកម្មភាពនេះទេ' : 'Activity not found'}
          </h1>
          <Link to="/" className="mt-4 inline-block text-sm font-bold text-[#054722] underline">
            {t('navHome', lang)}
          </Link>
        </div>
      </AppShell>
    );
  }

  const parentDest = destinations.find((d) => d.id === activity.destinationId);
  const coords = activity.location || parentDest?.location;

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl px-4 py-6 lg:px-6">
        <Link
          to={parentDest ? `/places/${parentDest.slug}` : '/explore'}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#054722]"
        >
          <ArrowLeft className="h-4 w-4" />
          {parentDest ? pickLocalized(parentDest.name, lang) : t('navExplore', lang)}
        </Link>

        <div className="mt-4 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-[#E6E0D0]">
          <img
            src={getOptimizedImageUrl(activity.coverImage, { width: 1200 })}
            alt={pickLocalized(activity.name, lang)}
            className="h-64 w-full object-cover sm:h-80"
          />
          <div className="p-6">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="rounded-full bg-[#E5F3EA] px-3 py-1 capitalize text-[#054722]">
                {activity.category}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF6D6] px-3 py-1 text-[#022B13]">
                <Clock className="h-3.5 w-3.5" /> {activity.durationMinutes} {t('minutes', lang)}
              </span>
            </div>

            <h1 className="mt-3 text-2xl font-extrabold text-[#111E16] sm:text-3xl">
              {pickLocalized(activity.name, lang)}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#43564A]">
              {pickLocalized(activity.description, lang)}
            </p>

            {parentDest && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#FAF9F5] p-4 ring-1 ring-[#E6E0D0]">
                <div className="flex items-center gap-3">
                  <MapPin className="h-5 w-5 text-[#054722]" />
                  <div>
                    <div className="text-xs text-[#6C8073]">
                      {lang === 'km' ? 'ស្ថិតនៅតំបន់ទេសចរណ៍' : 'Located at'}
                    </div>
                    <Link
                      to={`/places/${parentDest.slug}`}
                      className="text-sm font-extrabold text-[#054722] hover:underline"
                    >
                      {pickLocalized(parentDest.name, lang)}
                    </Link>
                  </div>
                </div>
                {coords && (
                  <a
                    href={getGoogleMapsDirectionsUrl(coords)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#054722] px-4 text-xs font-bold text-white"
                  >
                    <Navigation className="h-4 w-4 text-[#F5C400]" />
                    {t('directions', lang)}
                  </a>
                )}
              </div>
            )}

            {coords && (
              <div className="mt-5">
                <MiniLocationMap
                  center={coords}
                  markers={[
                    {
                      id: activity.id,
                      label: pickLocalized(activity.name, lang),
                      latitude: coords.latitude,
                      longitude: coords.longitude,
                      kind: 'main',
                    },
                  ]}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
};
