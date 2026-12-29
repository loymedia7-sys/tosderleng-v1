import React, { useMemo, useState } from 'react';
import { Clock, MapPin, Navigation, Phone, Search, Star } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { getOptimizedImageUrl } from '../lib/cloudinary';
import { getGoogleMapsDirectionsUrl } from '../lib/geo';
import { pickLocalized, t } from '../lib/i18n';

interface DirectoryServicePageProps {
  serviceType: 'food' | 'stay';
}

export const DirectoryServicePage: React.FC<DirectoryServicePageProps> = ({ serviceType }) => {
  const { lang, services, districts } = useApp();
  const [search, setSearch] = useState('');
  const [districtId, setDistrictId] = useState('all');

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    return services.filter((s) => {
      if (s.type !== serviceType) return false;
      if (districtId !== 'all' && s.districtId !== districtId) return false;
      if (!q) return true;
      return `${s.name.km} ${s.name.en} ${s.description.km} ${s.description.en} ${s.address}`
        .toLowerCase()
        .includes(q);
    });
  }, [services, serviceType, districtId, search]);

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-6 lg:px-6">
        <div className="mb-5">
          <h1 className="text-2xl font-extrabold text-[#111E16]">
            {serviceType === 'food'
              ? lang === 'km'
                ? 'ម្ហូបអាហារ និងភោជនីយដ្ឋានបាត់ដំបង'
                : 'Battambang Food & Restaurants'
              : lang === 'km'
              ? 'សណ្ឋាគារ និងផ្ទះសំណាក់'
              : 'Hotels, Resorts & Guesthouses'}
          </h1>
          <p className="mt-1 text-xs text-[#6C8073]">
            {items.length}{' '}
            {serviceType === 'food'
              ? lang === 'km'
                ? 'ភោជនីយដ្ឋាន និងហាងកាហ្វេ'
                : 'local eateries & cafés'
              : lang === 'km'
              ? 'កន្លែងស្នាក់នៅបានជ្រើសរើស'
              : 'curated places to stay'}
          </p>
        </div>

        <div className="mb-5 grid gap-3 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-[#E6E0D0] sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C8073]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'km' ? 'ស្វែងរកឈ្មោះ ឬទីតាំង...' : 'Search by name or street...'}
              className="h-11 w-full rounded-xl bg-[#FAF9F5] pl-10 pr-4 text-sm ring-1 ring-[#E6E0D0]"
            />
          </div>
          <select
            value={districtId}
            onChange={(e) => setDistrictId(e.target.value)}
            className="h-11 rounded-xl bg-[#FAF9F5] px-3 text-xs font-semibold ring-1 ring-[#E6E0D0]"
          >
            <option value="all">{t('allDistricts', lang)}</option>
            {districts.map((d) => (
              <option key={d.id} value={d.id}>
                {pickLocalized(d.name, lang)}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3">
          {items.map((item) => (
            <div
              key={item.id}
              className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-[#E6E0D0]/80"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#E5F3EA] sm:aspect-[16/10]">
                <img
                  src={getOptimizedImageUrl(item.coverImage, { width: 640 })}
                  alt={pickLocalized(item.name, lang)}
                  loading="lazy"
                  className="h-full w-full object-cover"
                />
                {item.priceRange && (
                  <span className="absolute left-2 top-2 max-w-[68%] truncate rounded-full bg-[#054722]/90 px-2 py-0.5 text-[10px] font-bold text-white sm:left-3 sm:top-3 sm:px-2.5 sm:py-1 sm:text-[11px]">
                    {item.priceRange}
                  </span>
                )}
                <span className="absolute bottom-2 right-2 inline-flex items-center gap-0.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-bold text-white sm:bottom-3 sm:right-3 sm:gap-1 sm:px-2.5 sm:py-1 sm:text-xs">
                  <Star className="h-3 w-3 fill-[#F5C400] text-[#F5C400] sm:h-3.5 sm:w-3.5" />
                  {item.rating.toFixed(1)}
                </span>
              </div>

              <div className="flex min-w-0 flex-1 flex-col p-2.5 sm:p-4">
                <h2 className="line-clamp-2 text-[13px] font-extrabold leading-snug text-[#111E16] sm:text-base">
                  {pickLocalized(item.name, lang)}
                </h2>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#6C8073] sm:mt-1.5 sm:text-xs">
                  {pickLocalized(item.description, lang)}
                </p>

                <div className="mt-2 space-y-1 text-[11px] text-[#43564A] sm:mt-3 sm:space-y-1.5 sm:text-xs">
                  <div className="flex items-start gap-1">
                    <MapPin className="mt-0.5 h-3 w-3 shrink-0 text-[#054722] sm:h-3.5 sm:w-3.5" />
                    <span className="line-clamp-1">{item.address}</span>
                  </div>
                  {item.openingHours && (
                    <div className="hidden items-center gap-1.5 sm:flex">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-[#054722]" />
                      <span>{item.openingHours}</span>
                    </div>
                  )}
                  {item.contact && (
                    <div className="hidden items-center gap-1.5 sm:flex">
                      <Phone className="h-3.5 w-3.5 shrink-0 text-[#054722]" />
                      <span>{item.contact}</span>
                    </div>
                  )}
                </div>

                <div className="mt-auto pt-2.5 sm:pt-4">
                  <a
                    href={getGoogleMapsDirectionsUrl(item.location)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] w-full items-center justify-center gap-1 rounded-xl bg-[#054722] px-2 text-[11px] font-bold text-white transition hover:bg-[#0A5E2E] sm:min-h-[44px] sm:gap-1.5 sm:text-xs"
                  >
                    <Navigation className="h-3.5 w-3.5 shrink-0 text-[#F5C400] sm:h-4 sm:w-4" />
                    <span className="truncate">{t('directions', lang)}</span>
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
};
