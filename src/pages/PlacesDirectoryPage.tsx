import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MapPin } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { DestinationCard } from '../components/ui/DestinationCard';
import { CategoryIcon } from '../components/ui/CategoryIcon';
import { pickLocalized, t } from '../lib/i18n';
import { getOptimizedImageUrl } from '../lib/cloudinary';

interface PlacesDirectoryPageProps {
  mode: 'all' | 'category' | 'district';
}

export const PlacesDirectoryPage: React.FC<PlacesDirectoryPageProps> = ({ mode }) => {
  const { slug } = useParams();
  const { lang, destinations, categories, districts } = useApp();

  const activeCategory = mode === 'category' ? categories.find((c) => c.slug === slug) : undefined;
  const activeDistrict = mode === 'district' ? districts.find((d) => d.slug === slug) : undefined;

  const list = destinations.filter((d) => {
    if (mode === 'category' && activeCategory) return d.categoryId === activeCategory.id;
    if (mode === 'district' && activeDistrict) return d.districtId === activeDistrict.id;
    return true;
  });

  const heading =
    mode === 'category' && activeCategory
      ? pickLocalized(activeCategory.name, lang)
      : mode === 'district' && activeDistrict
      ? pickLocalized(activeDistrict.name, lang)
      : t('navPlaces', lang);

  return (
    <AppShell>
      {mode === 'district' && activeDistrict && (
        <div className="relative h-56 overflow-hidden bg-[#022B13] text-white sm:h-64">
          <img
            src={getOptimizedImageUrl(activeDistrict.coverImage, { width: 1400 })}
            alt={heading}
            className="h-full w-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#022B13] via-[#022B13]/40 to-transparent" />
          <div className="absolute bottom-5 left-0 right-0 mx-auto max-w-7xl px-4 lg:px-6">
            <Link
              to="/explore"
              className="mb-2 inline-flex items-center gap-1 text-xs font-semibold text-[#F5C400]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> {t('navExplore', lang)}
            </Link>
            <h1 className="text-2xl font-extrabold sm:text-4xl">{heading}</h1>
            <p className="mt-1.5 max-w-2xl text-xs text-[#E5F3EA]/90 sm:text-sm">
              {pickLocalized(activeDistrict.description, lang)}
            </p>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-7xl px-4 py-6 lg:px-6">
        {mode !== 'district' && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {activeCategory && (
                <span
                  className="flex h-12 w-12 items-center justify-center rounded-2xl text-white shadow-sm"
                  style={{ backgroundColor: activeCategory.color }}
                >
                  <CategoryIcon name={activeCategory.icon} className="h-6 w-6" />
                </span>
              )}
              <div>
                <h1 className="text-2xl font-extrabold text-[#111E16]">{heading}</h1>
                <p className="text-xs text-[#6C8073]">
                  {list.length} {lang === 'km' ? 'ទីកន្លែង' : 'destinations'}
                </p>
              </div>
            </div>
            <Link
              to="/map"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#054722] px-4 text-xs font-bold text-white"
            >
              <MapPin className="h-4 w-4 text-[#F5C400]" />
              {t('openMap', lang)}
            </Link>
          </div>
        )}

        {/* Quick Pills for switching category/district */}
        <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto pb-1">
          {mode === 'district'
            ? districts.map((d) => (
                <Link
                  key={d.id}
                  to={`/districts/${d.slug}`}
                  className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold ${
                    d.slug === slug
                      ? 'bg-[#054722] text-white'
                      : 'bg-white text-[#43564A] ring-1 ring-[#E6E0D0]'
                  }`}
                >
                  {pickLocalized(d.name, lang)}
                </Link>
              ))
            : categories.map((c) => (
                <Link
                  key={c.id}
                  to={`/categories/${c.slug}`}
                  className={`shrink-0 rounded-full px-3.5 py-2 text-xs font-bold ${
                    c.slug === slug
                      ? 'bg-[#054722] text-white'
                      : 'bg-white text-[#43564A] ring-1 ring-[#E6E0D0]'
                  }`}
                >
                  {pickLocalized(c.name, lang)}
                </Link>
              ))}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3">
          {list.map((dest) => (
            <DestinationCard key={dest.id} destination={dest} />
          ))}
        </div>
      </div>
    </AppShell>
  );
};
