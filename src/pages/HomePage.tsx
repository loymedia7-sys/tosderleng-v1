import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Clock,
  Compass,
  Map as MapIcon,
  MapPin,
  Route,
  Search,
  Sparkles,
  Star,
  Utensils,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { DestinationCard, DestinationCardSkeleton } from '../components/ui/DestinationCard';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { pickLocalized, t } from '../lib/i18n';
import { getOptimizedImageUrl } from '../lib/cloudinary';

export const HomePage: React.FC = () => {
  const {
    lang,
    catalogLoading,
    destinations,
    categories,
    districts,
    activities,
    services,
    itineraries,
    siteSettings,
  } = useApp();
  const [queryText, setQueryText] = useState('');
  const navigate = useNavigate();

  const popular = [...destinations].sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0)).slice(0, 6);
  const recommended = destinations.filter((d) => d.featured).slice(0, 4);
  const hiddenGems = destinations.filter((d) => d.hiddenGem).slice(0, 4);
  const recent = [...destinations]
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    .slice(0, 4);
  const foodAndStays = services.filter((s) => s.type === 'food' || s.type === 'stay').slice(0, 6);

  const heroTitle =
    lang === 'km'
      ? siteSettings.heroTitleKm || t('heroTitle', lang)
      : siteSettings.heroTitleEn || t('heroTitle', lang);
  const heroSubtitle =
    lang === 'km'
      ? siteSettings.heroSubtitleKm || t('heroDesc', lang)
      : siteSettings.heroSubtitleEn || t('heroDesc', lang);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    navigate(`/search?q=${encodeURIComponent(queryText.trim())}`);
  };

  return (
    <AppShell>
      {/* Hero Section */}
      <section className="relative flex min-h-[340px] items-center overflow-hidden bg-[#0E1B13] text-white sm:min-h-[430px]">
        <img
          src={getOptimizedImageUrl(siteSettings.heroImage, {
            width: 2000,
            quality: 'auto:best',
          })}
          alt="Battambang landscape"
          className="absolute inset-0 h-full w-full object-cover object-center"
        />
        {/* Clean, light neutral scrim so natural photo colors stay vivid and sharp */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/55 via-black/25 to-black/5" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-black/15" />

        <div className="relative mx-auto w-full max-w-7xl px-4 pb-10 pt-8 sm:pb-14 sm:pt-12 lg:px-6">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/35 px-3 py-1 text-xs font-bold text-[#F5C400] ring-1 ring-white/25 backdrop-blur-sm">
              <Sparkles className="h-3.5 w-3.5" />
              {lang === 'km' ? 'ខេត្តបាត់ដំបង • កម្ពុជា' : 'Battambang Province • Cambodia'}
            </span>
            <h1 className="mt-3 text-3xl font-extrabold leading-snug tracking-normal drop-shadow-[0_2px_10px_rgba(0,0,0,0.55)] sm:text-5xl">
              {heroTitle}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-white/95 drop-shadow-[0_1px_6px_rgba(0,0,0,0.55)] sm:text-base">
              {heroSubtitle}
            </p>

            {/* Hero Search */}
            <form onSubmit={handleSearchSubmit} className="mt-6 flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6C8073]" />
                <input
                  type="search"
                  value={queryText}
                  onChange={(e) => setQueryText(e.target.value)}
                  placeholder={t('searchPlaceholder', lang)}
                  className="h-12 w-full rounded-2xl bg-white/96 pl-11 pr-4 text-sm font-medium text-[#111E16] placeholder:text-[#6C8073] shadow-xl backdrop-blur-sm focus:outline-none focus:ring-2 focus:ring-[#F5C400]"
                />
              </div>
              <button
                type="submit"
                className="flex h-12 shrink-0 items-center justify-center rounded-2xl bg-[#F5C400] px-5 text-sm font-extrabold text-[#022B13] shadow-xl transition hover:bg-[#E5B300] active:scale-95"
              >
                {lang === 'km' ? 'ស្វែងរក' : 'Search'}
              </button>
            </form>

            {/* Quick Stats */}
            <div className="mt-5 flex flex-wrap items-center gap-3 text-xs font-semibold text-white">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/35 px-3 py-1 backdrop-blur-sm">
                <MapPin className="h-3.5 w-3.5 text-[#F5C400]" />
                {destinations.length}+ {lang === 'km' ? 'តំបន់ទេសចរណ៍' : 'Destinations'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/35 px-3 py-1 backdrop-blur-sm">
                <Compass className="h-3.5 w-3.5 text-[#F5C400]" />
                {districts.length} {lang === 'km' ? 'ស្រុក/ក្រុង' : 'Districts'}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-black/35 px-3 py-1 backdrop-blur-sm">
                <Route className="h-3.5 w-3.5 text-[#F5C400]" />
                {itineraries.length} {lang === 'km' ? 'ផែនការដំណើរ' : 'Curated Trips'}
              </span>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-10 px-4 pt-6 lg:px-6">
        {/* Quick Category Shortcuts */}
        <section>
          <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-8 lg:px-0">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/categories/${cat.slug}`}
                className="flex min-w-[96px] flex-col items-center gap-2 rounded-2xl bg-white p-3 text-center shadow-sm ring-1 ring-[#E6E0D0]/80 transition hover:-translate-y-0.5 hover:ring-[#054722]"
              >
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-xl text-white shadow-sm"
                  style={{ backgroundColor: cat.color }}
                >
                  <CategoryIcon name={cat.icon} className="h-5 w-5" />
                </span>
                <span className="line-clamp-1 text-xs font-bold text-[#111E16]">
                  {pickLocalized(cat.name, lang)}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Popular Destinations */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-[#111E16]">
              {t('popularDestinations', lang)}
            </h2>
            <Link
              to="/explore"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#054722] hover:underline"
            >
              {t('seeAll', lang)} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {catalogLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              {[1, 2, 3, 4].map((n) => (
                <DestinationCardSkeleton key={n} />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
              {popular.map((dest) => (
                <DestinationCard key={dest.id} destination={dest} variant="grid" />
              ))}
            </div>
          )}
        </section>

        {/* Interactive Map Feature Banner */}
        <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#054722] via-[#0A5E2E] to-[#022B13] p-6 text-white shadow-lg sm:p-8">
          <div className="relative z-10 flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-[#F5C400]">
                <MapIcon className="h-3.5 w-3.5" />
                {lang === 'km' ? 'ផែនទីទេសចរណ៍បាត់ដំបង' : 'Live Battambang Map'}
              </span>
              <h2 className="mt-2.5 text-2xl font-extrabold sm:text-3xl">
                {t('exploreOnMap', lang)}
              </h2>
              <p className="mt-1.5 text-sm text-[#E5F3EA]/85">{t('exploreOnMapDesc', lang)}</p>
            </div>
            <Link
              to="/map"
              className="inline-flex min-h-[48px] shrink-0 items-center gap-2 rounded-2xl bg-[#F5C400] px-6 py-3 text-sm font-extrabold text-[#022B13] shadow-md transition hover:bg-[#E5B300]"
            >
              <MapIcon className="h-4.5 w-4.5" />
              {t('openMap', lang)}
            </Link>
          </div>
        </section>

        {/* Recommended Destinations */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-[#111E16]">{t('recommended', lang)}</h2>
            <Link
              to="/places"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#054722] hover:underline"
            >
              {t('seeAll', lang)} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {recommended.map((dest) => (
              <DestinationCard key={dest.id} destination={dest} />
            ))}
          </div>
        </section>

        {/* Hidden Gems */}
        {hiddenGems.length > 0 && (
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-[#111E16]">{t('hiddenGems', lang)}</h2>
              <Link
                to="/explore"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#054722] hover:underline"
              >
                {t('seeAll', lang)} <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {hiddenGems.map((dest) => (
                <DestinationCard key={dest.id} destination={dest} />
              ))}
            </div>
          </section>
        )}

        {/* Things to Do (Activities) */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-[#111E16]">{t('thingsToDo', lang)}</h2>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {activities.slice(0, 8).map((act) => (
              <Link
                key={act.id}
                to={`/activities/${act.slug}`}
                className="group overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-[#E6E0D0] transition hover:shadow-md"
              >
                <div className="relative aspect-[16/10] overflow-hidden bg-[#E5F3EA]">
                  <img
                    src={getOptimizedImageUrl(act.coverImage, { width: 560 })}
                    alt={pickLocalized(act.name, lang)}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <span className="absolute bottom-1.5 right-1.5 inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white sm:bottom-2 sm:right-2 sm:px-2.5 sm:text-[11px]">
                    <Clock className="h-3 w-3 text-[#F5C400]" />
                    {act.durationMinutes} {t('minutes', lang)}
                  </span>
                </div>
                <div className="p-2.5 sm:p-3.5">
                  <h3 className="line-clamp-2 text-xs font-bold leading-snug text-[#111E16] group-hover:text-[#054722] sm:line-clamp-1 sm:text-sm">
                    {pickLocalized(act.name, lang)}
                  </h3>
                  <p className="mt-1 line-clamp-1 text-[11px] text-[#6C8073] sm:line-clamp-2 sm:text-xs">
                    {pickLocalized(act.description, lang)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Local Food & Stays */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-[#111E16]">{t('localFoodStays', lang)}</h2>
            <div className="flex gap-3 text-xs font-bold text-[#054722]">
              <Link to="/food" className="hover:underline">{t('navFood', lang)}</Link>
              <Link to="/stays" className="hover:underline">{t('navStays', lang)}</Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
            {foodAndStays.map((svc) => (
              <Link
                key={svc.id}
                to={svc.type === 'food' ? '/food' : '/stays'}
                className="flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-[#E6E0D0] transition hover:shadow-md sm:flex-row sm:gap-3 sm:p-3"
              >
                <img
                  src={getOptimizedImageUrl(svc.coverImage, { width: 400 })}
                  alt={pickLocalized(svc.name, lang)}
                  loading="lazy"
                  className="aspect-[16/10] w-full object-cover sm:h-20 sm:w-20 sm:shrink-0 sm:rounded-xl"
                />
                <div className="min-w-0 flex-1 p-2.5 sm:p-0">
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#FAF9F5] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#054722] ring-1 ring-[#E6E0D0] sm:px-2">
                    <Utensils className="h-3 w-3 text-[#C5930B]" />
                    {svc.type === 'food' ? t('navFood', lang) : t('navStays', lang)}
                  </span>
                  <h3 className="mt-1 line-clamp-2 text-xs font-bold leading-snug text-[#111E16] sm:truncate sm:text-sm">
                    {pickLocalized(svc.name, lang)}
                  </h3>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-[#6C8073] sm:text-xs">
                    <span className="truncate">{svc.priceRange}</span>
                    <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-[#111E16]">
                      <Star className="h-3 w-3 fill-[#F5C400] text-[#F5C400] sm:h-3.5 sm:w-3.5" />
                      {svc.rating.toFixed(1)}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>

        {/* Suggested Itineraries */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-[#111E16]">
              {t('suggestedItineraries', lang)}
            </h2>
            <Link
              to="/trips"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#054722] hover:underline"
            >
              {t('navTrips', lang)} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {itineraries.slice(0, 3).map((trip) => (
              <Link
                key={trip.id}
                to={`/trips/${trip.slug}`}
                className="group overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-[#E6E0D0] transition hover:shadow-md"
              >
                <div className="relative h-40 overflow-hidden bg-[#054722]">
                  <img
                    src={getOptimizedImageUrl(trip.coverImage, { width: 700 })}
                    alt={pickLocalized(trip.title, lang)}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <div className="flex items-center gap-2 text-[11px] font-semibold text-[#F5C400]">
                      <span>{trip.stops.length} {t('stops', lang)}</span>
                      <span>•</span>
                      <span>~{trip.estimatedDistanceKm} km</span>
                      <span>•</span>
                      <span>{trip.estimatedDurationHours} {t('hours', lang)}</span>
                    </div>
                    <h3 className="mt-1 line-clamp-1 text-base font-extrabold">
                      {pickLocalized(trip.title, lang)}
                    </h3>
                  </div>
                </div>
                <p className="line-clamp-2 p-3.5 text-xs text-[#6C8073]">
                  {pickLocalized(trip.description, lang)}
                </p>
              </Link>
            ))}
          </div>
        </section>

        {/* Explore by Battambang Districts */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-[#111E16]">
              {lang === 'km' ? 'ស្វែងយល់តាមស្រុក-ក្រុង' : 'Explore by District'}
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {districts.map((dist) => {
              const count = destinations.filter((d) => d.districtId === dist.id).length;
              return (
                <Link
                  key={dist.id}
                  to={`/districts/${dist.slug}`}
                  className="group relative h-28 overflow-hidden rounded-2xl bg-[#054722] sm:h-32"
                >
                  <img
                    src={getOptimizedImageUrl(dist.coverImage, { width: 480 })}
                    alt={pickLocalized(dist.name, lang)}
                    loading="lazy"
                    className="h-full w-full object-cover opacity-80 transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                  <div className="absolute bottom-2.5 left-3 right-3 text-white">
                    <div className="truncate text-xs font-bold sm:text-sm">
                      {pickLocalized(dist.name, lang)}
                    </div>
                    <div className="text-[11px] text-[#F5C400]">
                      {count} {lang === 'km' ? 'ទីកន្លែង' : 'places'}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Recently Added */}
        <section>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-extrabold text-[#111E16]">{t('recentlyAdded', lang)}</h2>
            <Link
              to="/places"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#054722] hover:underline"
            >
              {t('seeAll', lang)} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {recent.map((dest) => (
              <DestinationCard key={dest.id} destination={dest} />
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
};
