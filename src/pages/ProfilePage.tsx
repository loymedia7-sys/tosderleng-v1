import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CloudOff, Globe, Heart, LogOut, Route, Shield, Star, Trash2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { AppShell } from '../components/layout/AppShell';
import { GoogleSignInButton } from '../components/ui/GoogleSignInButton';
import { pickLocalized, t } from '../lib/i18n';
import {
  deleteReviewInDb,
  fetchUserItineraries,
  fetchUserReviews,
} from '../services/firestoreService';
import type { Itinerary, Review } from '../types';

export const ProfilePage: React.FC = () => {
  const {
    lang,
    setLang,
    firebaseUser,
    profile,
    isAdmin,
    signOut,
    favorites,
    destinations,
    showToast,
  } = useApp();

  const [myReviews, setMyReviews] = useState<Review[]>([]);
  const [myTrips, setMyTrips] = useState<Itinerary[]>([]);

  useEffect(() => {
    if (!firebaseUser) return;
    fetchUserReviews(firebaseUser.uid).then(setMyReviews).catch(() => {});
    fetchUserItineraries(firebaseUser.uid).then(setMyTrips).catch(() => {});
  }, [firebaseUser]);

  if (!firebaseUser || !profile) {
    return (
      <AppShell>
        <div className="mx-auto max-w-md space-y-4 px-4 py-12">
          <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-[#E6E0D0]">
            <img
              src="/app-icon-192.png"
              alt="TosDerLeng"
              className="mx-auto h-16 w-16 rounded-2xl"
            />
            <h1 className="mt-4 text-xl font-extrabold text-[#111E16]">
              {lang === 'km' ? 'គណនីអ្នកទេសចរ' : 'Visitor Profile'}
            </h1>
            <p className="mt-1 text-xs text-[#6C8073]">
              {lang === 'km'
                ? 'ចូលគណនីជាមួយ Google ដើម្បីគ្រប់គ្រងទីកន្លែងរក្សាទុក មតិ និងដំណើរកម្សាន្ត។'
                : 'Sign in with Google to view your saved spots, reviews, and custom trips.'}
            </p>
            <div className="mt-5">
              <GoogleSignInButton />
            </div>
          </div>
          <Link
            to="/offline"
            className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0] transition hover:ring-[#054722]"
          >
            <div className="flex items-center gap-3">
              <CloudOff className="h-6 w-6 text-[#054722]" />
              <div>
                <div className="text-sm font-extrabold text-[#111E16]">
                  {lang === 'km' ? 'មជ្ឈមណ្ឌលអហ្វឡាញ' : 'Offline Center'}
                </div>
                <div className="text-[11px] text-[#6C8073]">
                  {lang === 'km'
                    ? 'ទាញយកផែនទីខេត្ត និងរុករក GPS អហ្វឡាញ'
                    : 'Download province maps & navigate offline'}
                </div>
              </div>
            </div>
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-6 lg:px-6">
        {/* Profile Header Card */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
          <div className="flex items-center gap-4">
            {profile.photoURL ? (
              <img
                src={profile.photoURL}
                alt={profile.displayName}
                className="h-16 w-16 rounded-2xl object-cover ring-2 ring-[#054722]/20"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#054722] text-xl font-extrabold text-[#F5C400]">
                {profile.displayName.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-extrabold text-[#111E16]">{profile.displayName}</h1>
                {isAdmin && (
                  <span className="rounded-full bg-[#F5C400] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#022B13]">
                    Admin
                  </span>
                )}
              </div>
              <p className="text-xs text-[#6C8073]">{profile.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <Link
                to="/admin/dashboard"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#054722] px-4 text-xs font-bold text-white"
              >
                <Shield className="h-4 w-4 text-[#F5C400]" />
                {t('adminPanel', lang)}
              </Link>
            )}
            <button
              type="button"
              onClick={signOut}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#FAF9F5] px-4 text-xs font-bold text-[#43564A] ring-1 ring-[#E6E0D0]"
            >
              <LogOut className="h-4 w-4" />
              {t('signOut', lang)}
            </button>
          </div>
        </div>

        {/* Quick Stats & Language */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            to="/offline"
            className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0] transition hover:ring-[#054722]"
          >
            <CloudOff className="h-6 w-6 text-[#054722]" />
            <div>
              <div className="text-sm font-extrabold text-[#111E16]">
                {lang === 'km' ? 'មជ្ឈមណ្ឌលអហ្វឡាញ' : 'Offline Center'}
              </div>
              <div className="text-[11px] text-[#6C8073]">
                {lang === 'km' ? 'ផែនទី និង GPS អហ្វឡាញ' : 'Offline maps & GPS'}
              </div>
            </div>
          </Link>

          <Link
            to="/saved"
            className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0]"
          >
            <Heart className="h-6 w-6 text-rose-500" />
            <div>
              <div className="text-lg font-extrabold text-[#111E16]">{favorites.length}</div>
              <div className="text-xs text-[#6C8073]">{t('navSaved', lang)}</div>
            </div>
          </Link>

          <Link
            to="/trips"
            className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0]"
          >
            <Route className="h-6 w-6 text-[#054722]" />
            <div>
              <div className="text-lg font-extrabold text-[#111E16]">{myTrips.length}</div>
              <div className="text-xs text-[#6C8073]">{t('navTrips', lang)}</div>
            </div>
          </Link>

          <div className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0]">
            <div className="flex items-center gap-2.5">
              <Globe className="h-5 w-5 text-[#C5930B]" />
              <span className="text-xs font-bold text-[#111E16]">
                {lang === 'km' ? 'ភាសា' : 'Language'}
              </span>
            </div>
            <div className="flex gap-1 rounded-lg bg-[#FAF9F5] p-1 ring-1 ring-[#E6E0D0]">
              <button
                type="button"
                onClick={() => setLang('km')}
                className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                  lang === 'km' ? 'bg-[#054722] text-white' : 'text-[#43564A]'
                }`}
              >
                ខ្មែរ
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                  lang === 'en' ? 'bg-[#054722] text-white' : 'text-[#43564A]'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </div>

        {/* User's Reviews */}
        <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
          <h2 className="text-lg font-extrabold text-[#111E16]">
            {lang === 'km' ? 'ការវាយតម្លៃរបស់អ្នក' : 'Your Reviews'} ({myReviews.length})
          </h2>
          {myReviews.length === 0 ? (
            <p className="mt-3 text-xs text-[#6C8073]">
              {lang === 'km' ? 'អ្នកមិនទាន់បានសរសេរការវាយតម្លៃទេ។' : 'You have not written any reviews yet.'}
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              {myReviews.map((rev) => {
                const dest = destinations.find((d) => d.id === rev.destinationId);
                return (
                  <div
                    key={rev.id}
                    className="rounded-2xl bg-[#FAF9F5] p-4 ring-1 ring-[#E6E0D0]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Link
                        to={dest ? `/places/${dest.slug}` : '/explore'}
                        className="text-sm font-extrabold text-[#054722] hover:underline"
                      >
                        {dest ? pickLocalized(dest.name, lang) : rev.destinationId}
                      </Link>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          rev.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-900'
                            : rev.status === 'rejected'
                            ? 'bg-rose-100 text-rose-900'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {rev.status}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-1 text-xs font-bold text-[#111E16]">
                      <Star className="h-3.5 w-3.5 fill-[#F5C400] text-[#F5C400]" />
                      <span>{rev.rating} / 5</span>
                    </div>
                    <p className="mt-1.5 text-xs text-[#43564A]">{rev.comment}</p>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteReviewInDb(rev.id);
                        setMyReviews((prev) => prev.filter((r) => r.id !== rev.id));
                        showToast(lang === 'km' ? 'បានលុបមតិ' : 'Review removed');
                      }}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> {lang === 'km' ? 'លុប' : 'Delete'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
};
