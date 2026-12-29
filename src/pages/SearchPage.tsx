import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Compass, MapPin, Search, Utensils } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { DestinationCard } from '../components/ui/DestinationCard';
import { pickLocalized, t } from '../lib/i18n';

export const SearchPage: React.FC = () => {
  const { lang, destinations, activities, subLocations, services, categories, districts } = useApp();
  const [params, setParams] = useSearchParams();
  const [input, setInput] = useState(params.get('q') || '');

  const query = (params.get('q') || input).trim().toLowerCase();

  const results = useMemo(() => {
    if (!query) {
      return {
        destinations: destinations.slice(0, 6),
        activities: activities.slice(0, 4),
        subLocations: [],
        services: [],
      };
    }

    const matchDest = destinations.filter((d) => {
      const cat = categories.find((c) => c.id === d.categoryId);
      const dist = districts.find((x) => x.id === d.districtId);
      const hay = [
        d.name.km,
        d.name.en,
        d.description.km,
        d.description.en,
        ...(d.altNames || []),
        cat?.name.km,
        cat?.name.en,
        dist?.name.km,
        dist?.name.en,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(query);
    });

    const matchAct = activities.filter((a) =>
      `${a.name.km} ${a.name.en} ${a.description.km} ${a.description.en} ${a.category}`
        .toLowerCase()
        .includes(query)
    );

    const matchSub = subLocations.filter((s) =>
      `${s.name.km} ${s.name.en} ${s.description.km} ${s.description.en}`.toLowerCase().includes(query)
    );

    const matchSvc = services.filter((s) =>
      `${s.name.km} ${s.name.en} ${s.description.km} ${s.description.en} ${s.address}`
        .toLowerCase()
        .includes(query)
    );

    return {
      destinations: matchDest,
      activities: matchAct,
      subLocations: matchSub,
      services: matchSvc,
    };
  }, [query, destinations, activities, subLocations, services, categories, districts]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setParams(input.trim() ? { q: input.trim() } : {});
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-6 lg:px-6">
        <form onSubmit={handleSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#6C8073]" />
            <input
              type="search"
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setParams(e.target.value.trim() ? { q: e.target.value.trim() } : {}, { replace: true });
              }}
              placeholder={t('searchPlaceholder', lang)}
              className="h-12 w-full rounded-2xl bg-white pl-11 pr-4 text-sm ring-1 ring-[#E6E0D0] focus:outline-none focus:ring-2 focus:ring-[#054722]"
            />
          </div>
        </form>

        <div className="mt-6 space-y-8">
          <section>
            <h2 className="mb-3 text-lg font-extrabold text-[#111E16]">
              {lang === 'km' ? 'តំបន់ទេសចរណ៍' : 'Destinations'} ({results.destinations.length})
            </h2>
            {results.destinations.length === 0 ? (
              <p className="text-xs text-[#6C8073]">
                {lang === 'km' ? 'គ្មានលទ្ធផល' : 'No matching destinations'}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3">
                {results.destinations.map((d) => (
                  <DestinationCard key={d.id} destination={d} />
                ))}
              </div>
            )}
          </section>

          {results.subLocations.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-extrabold text-[#111E16]">
                {t('subLocations', lang)} ({results.subLocations.length})
              </h2>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                {results.subLocations.map((sub) => {
                  const parent = destinations.find((d) => d.id === sub.destinationId);
                  return (
                    <Link
                      key={sub.id}
                      to={parent ? `/places/${parent.slug}` : '/explore'}
                      className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-white p-3 ring-1 ring-[#E6E0D0] sm:gap-3 sm:p-3.5"
                    >
                      <MapPin className="h-4.5 w-4.5 shrink-0 text-[#054722] sm:h-5 sm:w-5" />
                      <div className="min-w-0 flex-1">
                        <div className="line-clamp-2 text-xs font-bold text-[#111E16] sm:text-sm">
                          {pickLocalized(sub.name, lang)}
                        </div>
                        {parent && (
                          <div className="truncate text-[11px] text-[#6C8073] sm:text-xs">
                            {pickLocalized(parent.name, lang)}
                          </div>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {results.activities.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-extrabold text-[#111E16]">
                {t('thingsToDo', lang)} ({results.activities.length})
              </h2>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                {results.activities.map((a) => (
                  <Link
                    key={a.id}
                    to={`/activities/${a.slug}`}
                    className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-white p-3 ring-1 ring-[#E6E0D0] sm:gap-3 sm:p-3.5"
                  >
                    <Compass className="h-4.5 w-4.5 shrink-0 text-[#054722] sm:h-5 sm:w-5" />
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-2 text-xs font-bold text-[#111E16] sm:text-sm">
                        {pickLocalized(a.name, lang)}
                      </div>
                      <div className="line-clamp-1 text-[11px] text-[#6C8073] sm:text-xs">
                        {pickLocalized(a.description, lang)}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {results.services.length > 0 && (
            <section>
              <h2 className="mb-3 text-lg font-extrabold text-[#111E16]">
                {t('localFoodStays', lang)} ({results.services.length})
              </h2>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                {results.services.map((s) => (
                  <Link
                    key={s.id}
                    to={s.type === 'food' ? '/food' : '/stays'}
                    className="flex min-w-0 items-center gap-2.5 rounded-2xl bg-white p-3 ring-1 ring-[#E6E0D0] sm:gap-3 sm:p-3.5"
                  >
                    <Utensils className="h-4.5 w-4.5 shrink-0 text-[#C5930B] sm:h-5 sm:w-5" />
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-2 text-xs font-bold text-[#111E16] sm:text-sm">
                        {pickLocalized(s.name, lang)}
                      </div>
                      <div className="truncate text-[11px] text-[#6C8073] sm:text-xs">{s.address}</div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </AppShell>
  );
};
