import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, MapPin, Star } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { pickLocalized, t } from '../../lib/i18n';
import { getOptimizedImageUrl } from '../../lib/cloudinary';
import { formatDistance } from '../../lib/geo';
import type { Destination } from '../../types';

interface DestinationCardProps {
  destination: Destination;
  variant?: 'grid' | 'list' | 'compact';
  distanceKm?: number | null;
}

export const DestinationCard: React.FC<DestinationCardProps> = ({
  destination,
  variant = 'grid',
  distanceKm,
}) => {
  const { lang, categories, districts, isFavorited, toggleFavorite } = useApp();
  const saved = isFavorited(destination.id);
  const category = categories.find((c) => c.id === destination.categoryId);
  const district = districts.find((d) => d.id === destination.districtId);

  const imgSrc = getOptimizedImageUrl(destination.coverImage, {
    width: variant === 'compact' ? 520 : 720,
  });

  if (variant === 'list') {
    return (
      <div className="group flex gap-3.5 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-[#E6E0D0]/70 transition hover:shadow-md">
        <Link
          to={`/places/${destination.slug}`}
          className="relative h-28 w-28 shrink-0 overflow-hidden rounded-xl bg-[#E5F3EA]"
        >
          <img
            src={imgSrc}
            alt={pickLocalized(destination.name, lang)}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
          {destination.isFree && (
            <span className="absolute left-2 top-2 rounded-full bg-[#054722]/90 px-2 py-0.5 text-[10px] font-semibold text-white">
              {t('freeEntry', lang)}
            </span>
          )}
        </Link>

        <div className="flex min-w-0 flex-1 flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2">
              <Link to={`/places/${destination.slug}`} className="min-w-0 flex-1">
                <h3 className="truncate text-base font-bold text-[#111E16] group-hover:text-[#054722]">
                  {pickLocalized(destination.name, lang)}
                </h3>
              </Link>
              <button
                type="button"
                aria-label={t('save', lang)}
                onClick={() => toggleFavorite(destination.id)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FAF9F5] text-[#43564A] transition hover:bg-[#E5F3EA]"
              >
                <Heart
                  className={`h-4 w-4 ${saved ? 'fill-rose-500 text-rose-500' : ''}`}
                />
              </button>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#43564A]">
              {category && (
                <span className="rounded-md bg-[#E5F3EA] px-2 py-0.5 font-medium text-[#054722]">
                  {pickLocalized(category.name, lang)}
                </span>
              )}
              {district && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#0F763C]" />
                  {pickLocalized(district.name, lang)}
                </span>
              )}
            </div>
            <p className="mt-1.5 line-clamp-2 text-xs text-[#6C8073]">
              {pickLocalized(destination.description, lang)}
            </p>
          </div>

          <div className="mt-2 flex items-center justify-between text-xs">
            <div className="flex items-center gap-1 font-semibold text-[#111E16]">
              <Star className="h-3.5 w-3.5 fill-[#F5C400] text-[#F5C400]" />
              <span>{destination.rating.average.toFixed(1)}</span>
              <span className="font-normal text-[#6C8073]">
                ({destination.rating.count})
              </span>
            </div>
            {distanceKm != null && (
              <span className="font-medium text-[#054722]">
                {formatDistance(distanceKm, lang)}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`group flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-[#E6E0D0]/80 transition hover:-translate-y-0.5 hover:shadow-md ${
        variant === 'compact' ? 'w-[260px] shrink-0 sm:w-[285px]' : 'w-full'
      }`}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[#E5F3EA]">
        <Link to={`/places/${destination.slug}`} className="block h-full w-full">
          <img
            src={imgSrc}
            alt={pickLocalized(destination.name, lang)}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
        </Link>

        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          {category && (
            <span
              className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-white shadow-sm backdrop-blur-sm"
              style={{ backgroundColor: `${category.color}E6` }}
            >
              {pickLocalized(category.name, lang)}
            </span>
          )}
          {destination.hiddenGem && (
            <span className="rounded-full bg-[#F5C400] px-2.5 py-1 text-[11px] font-bold text-[#022B13] shadow-sm">
              {lang === 'km' ? 'តំបន់ពិសេស' : 'Hidden Gem'}
            </span>
          )}
        </div>

        <button
          type="button"
          aria-label={t('save', lang)}
          onClick={() => toggleFavorite(destination.id)}
          className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-[#111E16] shadow-sm backdrop-blur transition hover:scale-105 active:scale-95"
        >
          <Heart className={`h-4.5 w-4.5 ${saved ? 'fill-rose-500 text-rose-500' : ''}`} />
        </button>

        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs text-white">
          <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 font-medium backdrop-blur-sm">
            <MapPin className="h-3.5 w-3.5 text-[#F5C400]" />
            {district ? pickLocalized(district.name, lang) : 'Battambang'}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-black/45 px-2.5 py-1 font-bold backdrop-blur-sm">
            <Star className="h-3.5 w-3.5 fill-[#F5C400] text-[#F5C400]" />
            {destination.rating.average.toFixed(1)}
          </span>
        </div>
      </div>

      <Link to={`/places/${destination.slug}`} className="flex flex-1 flex-col p-3.5">
        <h3 className="line-clamp-1 text-base font-bold text-[#111E16] group-hover:text-[#054722]">
          {pickLocalized(destination.name, lang)}
        </h3>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#6C8073]">
          {pickLocalized(destination.description, lang)}
        </p>
        <div className="mt-3 flex items-center justify-between border-t border-[#F2EFE6] pt-2.5 text-xs">
          <span className="font-medium text-[#054722]">
            {destination.isFree ? t('freeEntry', lang) : destination.visitorInfo.entranceFee.foreigner}
          </span>
          {distanceKm != null ? (
            <span className="font-semibold text-[#43564A]">{formatDistance(distanceKm, lang)}</span>
          ) : (
            <span className="text-[#6C8073]">
              {destination.rating.count} {t('reviewsCount', lang)}
            </span>
          )}
        </div>
      </Link>
    </div>
  );
};

export const DestinationCardSkeleton: React.FC = () => (
  <div className="animate-pulse overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-[#E6E0D0]">
    <div className="aspect-[4/3] bg-[#E5F3EA]" />
    <div className="space-y-2.5 p-3.5">
      <div className="h-4 w-3/4 rounded bg-[#E6E0D0]" />
      <div className="h-3 w-full rounded bg-[#F2EFE6]" />
      <div className="h-3 w-2/3 rounded bg-[#F2EFE6]" />
    </div>
  </div>
);
