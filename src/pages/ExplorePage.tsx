import React, { useMemo, useState } from 'react';
import { LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { DestinationCard } from '../components/ui/DestinationCard';
import { pickLocalized, t } from '../lib/i18n';

export const ExplorePage: React.FC = () => {
  const { lang, destinations, categories, districts } = useApp();
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [districtId, setDistrictId] = useState('all');
  const [minRating, setMinRating] = useState(0);
  const [entryFilter, setEntryFilter] = useState<'all' | 'free' | 'paid'>('all');
  const [sortBy, setSortBy] = useState<'popular' | 'rating' | 'recent'>('popular');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return destinations
      .filter((d) => {
        if (categoryId !== 'all' && d.categoryId !== categoryId) return false;
        if (districtId !== 'all' && d.districtId !== districtId) return false;
        if (d.rating.average < minRating) return false;
        if (entryFilter === 'free' && !d.isFree) return false;
        if (entryFilter === 'paid' && d.isFree) return false;
        if (!q) return true;
        const haystack = [
          d.name.km,
          d.name.en,
          d.description.km,
          d.description.en,
          ...(d.altNames || []),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (sortBy === 'rating') return b.rating.average - a.rating.average;
        if (sortBy === 'recent') return (b.createdAt || '').localeCompare(a.createdAt || '');
        return (b.viewCount || 0) - (a.viewCount || 0);
      });
  }, [destinations, search, categoryId, districtId, minRating, entryFilter, sortBy]);

  const hasFilters =
    search || categoryId !== 'all' || districtId !== 'all' || minRating > 0 || entryFilter !== 'all';

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-6 lg:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#111E16]">{t('navExplore', lang)}</h1>
            <p className="text-xs text-[#6C8073]">
              {filtered.length} {lang === 'km' ? 'តំបន់ទេសចរណ៍នៅបាត់ដំបង' : 'destinations in Battambang'}
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-white p-1 ring-1 ring-[#E6E0D0]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                viewMode === 'grid' ? 'bg-[#054722] text-white' : 'text-[#6C8073]'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                viewMode === 'list' ? 'bg-[#054722] text-white' : 'text-[#6C8073]'
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div className="mt-4 space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#6C8073]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('searchPlaceholder', lang)}
              className="h-11 w-full rounded-xl bg-[#FAF9F5] pl-10 pr-4 text-sm ring-1 ring-[#E6E0D0] focus:outline-none focus:ring-2 focus:ring-[#054722]"
            />
          </div>

          {/* Category Horizontal Pills */}
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            <button
              type="button"
              onClick={() => setCategoryId('all')}
              className={`min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-bold transition ${
                categoryId === 'all'
                  ? 'bg-[#054722] text-white'
                  : 'bg-[#FAF9F5] text-[#43564A] ring-1 ring-[#E6E0D0]'
              }`}
            >
              {t('allCategories', lang)}
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryId(cat.id)}
                className={`min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-bold transition ${
                  categoryId === cat.id
                    ? 'bg-[#054722] text-white'
                    : 'bg-[#FAF9F5] text-[#43564A] ring-1 ring-[#E6E0D0]'
                }`}
              >
                {pickLocalized(cat.name, lang)}
              </button>
            ))}
          </div>

          {/* Secondary Filters */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <select
              value={districtId}
              onChange={(e) => setDistrictId(e.target.value)}
              className="h-11 rounded-xl bg-[#FAF9F5] px-3 text-xs font-semibold text-[#111E16] ring-1 ring-[#E6E0D0]"
            >
              <option value="all">{t('allDistricts', lang)}</option>
              {districts.map((dist) => (
                <option key={dist.id} value={dist.id}>
                  {pickLocalized(dist.name, lang)}
                </option>
              ))}
            </select>

            <select
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value))}
              className="h-11 rounded-xl bg-[#FAF9F5] px-3 text-xs font-semibold text-[#111E16] ring-1 ring-[#E6E0D0]"
            >
              <option value={0}>{lang === 'km' ? 'គ្រប់ការវាយតម្លៃ' : 'Any Rating'}</option>
              <option value={4}>★ 4.0+</option>
              <option value={4.5}>★ 4.5+</option>
            </select>

            <select
              value={entryFilter}
              onChange={(e) => setEntryFilter(e.target.value as 'all' | 'free' | 'paid')}
              className="h-11 rounded-xl bg-[#FAF9F5] px-3 text-xs font-semibold text-[#111E16] ring-1 ring-[#E6E0D0]"
            >
              <option value="all">{lang === 'km' ? 'ឥតគិតថ្លៃ & សំបុត្រ' : 'Free & Ticketed'}</option>
              <option value="free">{t('freeEntry', lang)}</option>
              <option value="paid">{t('paidEntry', lang)}</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'popular' | 'rating' | 'recent')}
              className="h-11 rounded-xl bg-[#FAF9F5] px-3 text-xs font-semibold text-[#111E16] ring-1 ring-[#E6E0D0]"
            >
              <option value="popular">{lang === 'km' ? 'ពេញនិយមបំផុត' : 'Most Popular'}</option>
              <option value="rating">{lang === 'km' ? 'ពិន្ទុខ្ពស់បំផុត' : 'Highest Rated'}</option>
              <option value="recent">{lang === 'km' ? 'ថ្មីបំផុត' : 'Recently Added'}</option>
            </select>
          </div>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategoryId('all');
                setDistrictId('all');
                setMinRating(0);
                setEntryFilter('all');
              }}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#054722] hover:underline"
            >
              <X className="h-3.5 w-3.5" />
              {lang === 'km' ? 'សម្អាតតម្រងទាំងអស់' : 'Clear all filters'}
            </button>
          )}
        </div>

        {/* Results */}
        {filtered.length === 0 ? (
          <div className="mt-8 rounded-2xl bg-white p-10 text-center ring-1 ring-[#E6E0D0]">
            <SlidersHorizontal className="mx-auto h-10 w-10 text-[#6C8073]" />
            <p className="mt-3 text-base font-bold text-[#111E16]">
              {lang === 'km' ? 'រកមិនឃើញទីកន្លែងដែលត្រូវនឹងតម្រងទេ' : 'No matching destinations found'}
            </p>
          </div>
        ) : viewMode === 'list' ? (
          <div className="mt-5 grid gap-3.5 md:grid-cols-2">
            {filtered.map((dest) => (
              <DestinationCard key={dest.id} destination={dest} variant="list" />
            ))}
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3">
            {filtered.map((dest) => (
              <DestinationCard key={dest.id} destination={dest} variant="grid" />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
};
