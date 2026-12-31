import React from 'react';
import { Link } from 'react-router-dom';
import { CloudOff, Heart } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { DestinationCard } from '../components/ui/DestinationCard';
import { GoogleSignInButton } from '../components/ui/GoogleSignInButton';
import { t } from '../lib/i18n';

export const SavedPage: React.FC = () => {
  const { lang, firebaseUser, favorites, destinations } = useApp();
  const savedDestinations = destinations.filter((d) =>
    favorites.some((f) => f.destinationId === d.id)
  );

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-6 lg:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold text-[#111E16]">{t('navSaved', lang)}</h1>
            <p className="mt-1 text-xs text-[#6C8073]">
              {lang === 'km'
                ? 'ទីកន្លែងទេសចរណ៍ដែលអ្នកបានរក្សាទុកសម្រាប់ដំណើរកម្សាន្តបន្ទាប់'
                : 'Destinations you have bookmarked for your next Battambang adventure.'}
            </p>
          </div>
          <Link
            to="/offline"
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#054722] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#0A5E2E]"
          >
            <CloudOff className="h-4 w-4 text-[#F5C400]" />
            <span>{lang === 'km' ? 'មជ្ឈមណ្ឌលអហ្វឡាញ' : 'Offline Center'}</span>
          </Link>
        </div>

        {!firebaseUser ? (
          <div className="mx-auto mt-8 max-w-md rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-[#E6E0D0]">
            <Heart className="mx-auto h-11 w-11 text-[#054722]" />
            <h2 className="mt-3 text-lg font-extrabold text-[#111E16]">
              {lang === 'km' ? 'ចូលគណនីដើម្បីរក្សាទុកទីកន្លែង' : 'Sign in to sync your saved places'}
            </h2>
            <p className="mt-1.5 text-xs text-[#6C8073]">
              {lang === 'km'
                ? 'រក្សាទុកតំបន់ទេសចរណ៍ដែលអ្នកចូលចិត្ត និងចូលមើលបានគ្រប់ឧបករណ៍។'
                : 'Keep your favorite Battambang spots synced across phone and desktop.'}
            </p>
            <div className="mt-5">
              <GoogleSignInButton />
            </div>
          </div>
        ) : savedDestinations.length === 0 ? (
          <div className="mt-8 rounded-3xl bg-white p-10 text-center ring-1 ring-[#E6E0D0]">
            <Heart className="mx-auto h-10 w-10 text-[#6C8073]" />
            <p className="mt-3 text-sm font-bold text-[#111E16]">
              {lang === 'km' ? 'មិនទាន់មានទីកន្លែងដែលបានរក្សាទុកទេ' : 'No saved destinations yet'}
            </p>
            <Link
              to="/explore"
              className="mt-4 inline-flex min-h-[44px] items-center rounded-xl bg-[#054722] px-5 text-xs font-bold text-white"
            >
              {t('navExplore', lang)}
            </Link>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-4 lg:grid-cols-3">
            {savedDestinations.map((dest) => (
              <DestinationCard key={dest.id} destination={dest} />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
};
