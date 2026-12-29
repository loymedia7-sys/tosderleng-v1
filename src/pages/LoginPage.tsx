import React from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Compass, Heart, Loader2, Star } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { GoogleSignInButton } from '../components/ui/GoogleSignInButton';
import { t } from '../lib/i18n';

export const LoginPage: React.FC = () => {
  const { lang, firebaseUser, authLoading, isAdmin } = useApp();
  const navigate = useNavigate();

  if (authLoading) {
    return (
      <AppShell>
        <div className="flex min-h-[50vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-[#054722]" />
        </div>
      </AppShell>
    );
  }

  if (firebaseUser) {
    return <Navigate to={isAdmin ? '/admin' : '/profile'} replace />;
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-md px-4 py-12">
        <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-[#E6E0D0]">
          <img
            src="/app-icon-192.png"
            alt="TosDerLeng"
            className="mx-auto h-20 w-20 rounded-2xl shadow-md"
          />
          <h1 className="mt-4 text-2xl font-extrabold text-[#054722]">{t('appName', lang)}</h1>
          <p className="mt-1 text-xs text-[#6C8073]">
            {lang === 'km'
              ? 'ចូលគណនីដើម្បីរក្សាទុកទីកន្លែង សរសេរការវាយតម្លៃ បង្ហោះរូបភាព និងរក្សាទុកផែនការដំណើរ'
              : 'Sign in with Google to save favorites, write reviews, upload photos, and save Battambang itineraries.'}
          </p>

          <div className="mt-5 space-y-2 text-left text-xs text-[#43564A]">
            <div className="flex items-center gap-2.5 rounded-xl bg-[#FAF9F5] p-2.5">
              <Heart className="h-4 w-4 text-rose-500" />
              <span>{lang === 'km' ? 'រក្សាទុកទីកន្លែងដែលចូលចិត្ត' : 'Save favorite destinations'}</span>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl bg-[#FAF9F5] p-2.5">
              <Star className="h-4 w-4 text-[#F5C400]" />
              <span>{lang === 'km' ? 'វាយតម្លៃ និងចែករំលែកបទពិសោធន៍' : 'Rate & review places you visit'}</span>
            </div>
            <div className="flex items-center gap-2.5 rounded-xl bg-[#FAF9F5] p-2.5">
              <Compass className="h-4 w-4 text-[#054722]" />
              <span>{lang === 'km' ? 'បង្កើត និងរក្សាទុកផែនការដំណើរ' : 'Save custom multi-stop itineraries'}</span>
            </div>
          </div>

          <div className="mt-6">
            <GoogleSignInButton onSuccess={() => navigate(isAdmin ? '/admin' : '/profile')} />
          </div>
        </div>
      </div>
    </AppShell>
  );
};
