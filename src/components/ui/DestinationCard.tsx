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

function getCompactFeeLabel(rawFee: string | undefined, isFree: boolean, lang: 'km' | 'en'): string {
  if (isFree) return t('freeEntry', lang);
  const fee = (rawFee || '').trim();
  if (!fee) return t('paidEntry', lang);
  // Strip trailing parenthetical notes like "(includes cave & cliff)" so narrow 2-col cards stay clean
  const concise = fee.split(/[(\/]/)[0].trim();
  return concise || fee;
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
      <div className="group flex min-w-0 gap-3.5 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-[#E6E0D0]/70 transition hover:shadow-md">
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
      className={`group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-[#E6E0D0]/80 transition hover:-translate-y-0.5 hover:shadow-md ${
        variant === 'compact' ? 'w-[240px] shrink-0 sm:w-[285px]' : 'w-full min-w-0'
      }`}
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#E5F3EA]">
        <Link to={`/places/${destination.slug}`} className="block h-full w-full">
          <img
            src={imgSrc}
            alt={pickLocalized(destination.name, lang)}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
        </Link>

        <div className="absolute left-2 top-2 flex max-w-[70%] flex-wrap gap-1 sm:left-3 sm:top-3 sm:gap-1.5">
          {category && (
            <span
              className="truncate rounded-full px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm backdrop-blur-sm sm:px-2.5 sm:py-1 sm:text-[11px]"
              style={{ backgroundColor: `${category.color}E6` }}
            >
              {pickLocalized(category.name, lang)}
            </span>
          )}
          {destination.hiddenGem && (
            <span className="hidden rounded-full bg-[#F5C400] px-2.5 py-1 text-[11px] font-bold text-[#022B13] shadow-sm sm:inline-block">
              {lang === 'km' ? 'តំបន់ពិសេស' : 'Hidden Gem'}
            </span>
          )}
        </div>

        <button
          type="button"
          aria-label={t('save', lang)}
          onClick={() => toggleFavorite(destination.id)}
          className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#111E16] shadow-sm backdrop-blur transition hover:scale-105 active:scale-95 sm:right-3 sm:top-3 sm:h-10 sm:w-10"
        >
          <Heart className={`h-4 w-4 sm:h-4.5 sm:w-4.5 ${saved ? 'fill-rose-500 text-rose-500' : ''}`} />
        </button>

        <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between gap-1 text-[10px] text-white sm:bottom-2.5 sm:left-3 sm:right-3 sm:text-xs">
          <span className="inline-flex min-w-0 items-center gap-0.5 rounded-full bg-black/55 px-2 py-0.5 font-medium backdrop-blur-sm sm:gap-1 sm:px-2.5 sm:py-1">
            <MapPin className="h-3 w-3 shrink-0 text-[#F5C400] sm:h-3.5 sm:w-3.5" />
            <span className="truncate">
              {district ? pickLocalized(district.name, lang) : 'Battambang'}
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-black/55 px-1.5 py-0.5 font-bold backdrop-blur-sm sm:gap-1 sm:px-2.5 sm:py-1">
            <Star className="h-3 w-3 fill-[#F5C400] text-[#F5C400] sm:h-3.5 sm:w-3.5" />
            {destination.rating.average.toFixed(1)}
          </span>
        </div>
      </div>

      <Link to={`/places/${destination.slug}`} className="flex min-w-0 flex-1 flex-col p-2.5 sm:p-3.5">
        <h3 className="line-clamp-2 text-[13px] font-extrabold leading-snug text-[#111E16] group-hover:text-[#054722] sm:line-clamp-1 sm:text-base">
          {pickLocalized(destination.name, lang)}
        </h3>
        <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#6C8073] sm:text-xs">
          {pickLocalized(destination.description, lang)}
        </p>
        <div className="mt-auto flex items-center justify-between gap-1.5 border-t border-[#F2EFE6] pt-2 text-[11px] sm:pt-2.5 sm:text-xs">
          <span className="min-w-0 truncate font-bold text-[#054722]">
            {getCompactFeeLabel(destination.visitorInfo.entranceFee.foreigner, destination.isFree, lang)}
          </span>
          {distanceKm != null ? (
            <span className="shrink-0 font-semibold text-[#43564A]">
              {formatDistance(distanceKm, lang)}
            </span>
          ) : (
            <span className="shrink-0 text-[#6C8073]">
              ({destination.rating.count})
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
    <div className="space-y-2 p-2.5 sm:space-y-2.5 sm:p-3.5">
      <div className="h-3.5 w-3/4 rounded bg-[#E6E0D0]" />
      <div className="h-2.5 w-full rounded bg-[#F2EFE6]" />
      <div className="h-2.5 w-2/3 rounded bg-[#F2EFE6]" />
    </div>
  </div>
);
