import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  CloudOff,
  Compass,
  Globe,
  Heart,
  Home,
  Map as MapIcon,
  RefreshCw,
  Search,
  Shield,
  User,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { t } from '../../lib/i18n';

interface AppShellProps {
  children: React.ReactNode;
  hideFooter?: boolean;
  fullBleed?: boolean;
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  hideFooter = false,
  fullBleed = false,
}) => {
  const { lang, toggleLang, profile, isAdmin, toast } = useApp();
  const isOnline = useOnlineStatus();
  const [swUpdateReady, setSwUpdateReady] = useState(false);
  const location = useLocation();
  const isMapPage = location.pathname === '/map';

  useEffect(() => {
    const onSwUpdate = () => setSwUpdateReady(true);
    window.addEventListener('tdl-sw-update', onSwUpdate);
    return () => window.removeEventListener('tdl-sw-update', onSwUpdate);
  }, []);

  const mobileTabs = [
    { to: '/', label: t('navHome', lang), icon: Home, end: true },
    { to: '/explore', label: t('navExplore', lang), icon: Compass },
    { to: '/map', label: t('navMap', lang), icon: MapIcon },
    { to: '/saved', label: t('navSaved', lang), icon: Heart },
    { to: '/profile', label: t('navProfile', lang), icon: User },
  ];

  const desktopLinks = [
    { to: '/', label: t('navHome', lang), end: true },
    { to: '/explore', label: t('navExplore', lang) },
    { to: '/map', label: t('navMap', lang) },
    { to: '/friends', label: t('navLiveFriends', lang) },
    { to: '/offline', label: t('navOffline', lang) },
    { to: '/trips', label: t('navTrips', lang) },
    { to: '/food', label: t('navFood', lang) },
    { to: '/stays', label: t('navStays', lang) },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F5] text-[#111E16]">
      {/* Sticky Top Header */}
      {!isMapPage && (
        <header className="safe-top sticky top-0 z-40 border-b border-[#E6E0D0]/80 bg-[#FAF9F5]/92 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 lg:px-6">
            <Link to="/" className="flex min-w-0 items-center gap-2.5">
              <img
                src="/app-icon-96.png"
                alt="TosDerLeng"
                className="h-10 w-10 shrink-0 rounded-xl shadow-sm ring-1 ring-[#054722]/15"
              />
              <div className="min-w-0 leading-tight">
                <div className="truncate text-base font-extrabold tracking-tight text-[#054722]">
                  {t('appName', lang)}
                </div>
                <div className="truncate text-[11px] font-semibold text-[#6C8073]">
                  {t('appSubtitle', lang)}
                </div>
              </div>
            </Link>

            {/* Desktop Nav */}
            <nav className="hidden items-center gap-1 lg:flex">
              {desktopLinks.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `rounded-xl px-3 py-2 text-sm font-semibold transition ${
                      isActive
                        ? 'bg-[#054722] text-white shadow-sm'
                        : 'text-[#43564A] hover:bg-[#E5F3EA] hover:text-[#054722]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            {/* Right Actions */}
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {/* Mobile Live Friends quick button */}
              <Link
                to="/friends"
                title={t('navLiveFriends', lang)}
                aria-label={t('navLiveFriends', lang)}
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#E5F3EA] text-[#054722] ring-1 ring-[#054722]/20 transition hover:bg-[#054722] hover:text-white lg:hidden"
              >
                <Users className="h-4.5 w-4.5" />
              </Link>

              {/* Online / Offline Indicator */}
              <Link
                to="/offline"
                title={isOnline ? (lang === 'km' ? 'អនឡាញ • មជ្ឈមណ្ឌលអហ្វឡាញ' : 'Online • Offline Center') : (lang === 'km' ? 'កំពុងអហ្វឡាញ' : 'Offline Mode')}
                className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-bold ring-1 transition ${
                  isOnline
                    ? 'bg-emerald-50 text-emerald-900 ring-emerald-200 hover:bg-emerald-100'
                    : 'bg-amber-100 text-amber-950 ring-amber-300'
                }`}
              >
                {isOnline ? (
                  <Wifi className="h-3.5 w-3.5 text-emerald-700" />
                ) : (
                  <WifiOff className="h-3.5 w-3.5 text-amber-800" />
                )}
                <span className="hidden sm:inline">
                  {isOnline
                    ? lang === 'km'
                      ? 'អនឡាញ'
                      : 'Online'
                    : lang === 'km'
                    ? 'អហ្វឡាញ'
                    : 'Offline'}
                </span>
              </Link>

              <Link
                to="/search"
                aria-label="Search"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#054722] ring-1 ring-[#E6E0D0] transition hover:bg-[#E5F3EA]"
              >
                <Search className="h-4.5 w-4.5" />
              </Link>

              <button
                type="button"
                onClick={toggleLang}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-2.5 text-xs font-bold text-[#054722] ring-1 ring-[#E6E0D0] transition hover:bg-[#E5F3EA] sm:px-3"
                aria-label="Switch language"
              >
                <Globe className="h-4 w-4 text-[#C5930B]" />
                <span>{lang === 'km' ? 'ខ្មែរ' : 'EN'}</span>
              </button>

              {isAdmin && (
                <Link
                  to="/admin/dashboard"
                  className="hidden h-10 items-center gap-1.5 rounded-xl bg-[#F5C400] px-3 text-xs font-bold text-[#022B13] shadow-sm transition hover:bg-[#E5B300] sm:inline-flex"
                >
                  <Shield className="h-4 w-4" />
                  <span>Admin</span>
                </Link>
              )}

              <Link
                to={profile ? '/profile' : '/login'}
                className="hidden h-10 items-center gap-2 rounded-xl bg-[#054722] px-3.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#0A5E2E] lg:inline-flex"
              >
                {profile?.photoURL ? (
                  <img
                    src={profile.photoURL}
                    alt={profile.displayName}
                    className="h-6 w-6 rounded-full object-cover ring-1 ring-white/50"
                  />
                ) : (
                  <User className="h-4 w-4 text-[#F5C400]" />
                )}
                <span className="max-w-[110px] truncate">
                  {profile ? profile.displayName : t('navProfile', lang)}
                </span>
              </Link>
            </div>
          </div>

          {/* Offline Mode Banner */}
          {!isOnline && (
            <div className="border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-[11px] font-bold text-amber-950">
              <CloudOff className="mr-1.5 inline h-3.5 w-3.5 text-amber-700" />
              {lang === 'km'
                ? 'អ្នកកំពុងប្រើប្រាស់អហ្វឡាញ — ផែនទី និងទីកន្លែងដែលបានទាញយកនៅតែអាចប្រើបាន។'
                : 'You are offline — downloaded maps, destinations, and GPS navigation remain available.'}{' '}
              <Link to="/offline" className="underline text-[#054722]">
                {lang === 'km' ? 'បើកមជ្ឈមណ្ឌលអហ្វឡាញ' : 'Open Offline Center'}
              </Link>
            </div>
          )}

          {/* Service Worker Update Ready Banner */}
          {swUpdateReady && (
            <div className="border-t border-emerald-200 bg-[#E5F3EA] px-4 py-1.5 text-center text-[11px] font-bold text-[#054722]">
              <RefreshCw className="mr-1.5 inline h-3.5 w-3.5" />
              {lang === 'km'
                ? 'មានកំណែថ្មីនៃកម្មវិធីតោះដើរលេង។'
                : 'A new version of TosDerLeng is ready.'}{' '}
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="ml-1 rounded-md bg-[#054722] px-2 py-0.5 text-[10px] text-white"
              >
                {lang === 'km' ? 'ផ្ទុកឡើងវិញ' : 'Reload'}
              </button>
            </div>
          )}
        </header>
      )}

      {/* Main Content */}
      <main className={`min-w-0 flex-1 overflow-x-clip ${fullBleed ? '' : 'pb-24 lg:pb-12'}`}>
        {children}
      </main>

      {/* Footer (desktop & non-map pages) */}
      {!hideFooter && !isMapPage && (
        <footer className="mb-20 border-t border-[#E6E0D0] bg-[#022B13] text-[#E5F3EA] lg:mb-0">
          <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4 lg:px-6">
            <div>
              <div className="flex items-center gap-2.5">
                <img src="/app-icon-96.png" alt="TosDerLeng" className="h-10 w-10 rounded-xl" />
                <div>
                  <div className="text-base font-extrabold text-white">តោះដើរលេង TosDerLeng</div>
                  <div className="text-xs text-[#F5C400]">Battambang Explorer</div>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-[#E5F3EA]/75">
                {lang === 'km'
                  ? 'កម្មវិធីស្វែងយល់ពីទេសចរណ៍ខេត្តបាត់ដំបង រូបភាពពិត ផែនទីអន្តរកម្ម សកម្មភាព ម្ហូបឆ្ងាញ់ និងផែនការដំណើរ។'
                  : 'Mobile-first tourism discovery platform for Battambang Province — attractions, interactive maps, activities, local food, stays, and itineraries.'}
              </p>
            </div>

            <div>
              <h4 className="text-sm font-bold text-[#F5C400]">
                {lang === 'km' ? 'ស្វែងយល់' : 'Explore'}
              </h4>
              <ul className="mt-3 space-y-2 text-xs text-[#E5F3EA]/80">
                <li><Link to="/places" className="hover:text-white">{t('navPlaces', lang)}</Link></li>
                <li><Link to="/map" className="hover:text-white">{t('exploreOnMap', lang)}</Link></li>
                <li><Link to="/offline" className="hover:text-white">{lang === 'km' ? 'មជ្ឈមណ្ឌលអហ្វឡាញ' : 'Offline Center'}</Link></li>
                <li><Link to="/food" className="hover:text-white">{t('navFood', lang)}</Link></li>
                <li><Link to="/stays" className="hover:text-white">{t('navStays', lang)}</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-sm font-bold text-[#F5C400]">
                {lang === 'km' ? 'ផែនការដំណើរ' : 'Plan Your Trip'}
              </h4>
              <ul className="mt-3 space-y-2 text-xs text-[#E5F3EA]/80">
                <li><Link to="/trips" className="hover:text-white">{t('navTrips', lang)}</Link></li>
                <li><Link to="/saved" className="hover:text-white">{t('navSaved', lang)}</Link></li>
                <li><Link to="/about" className="hover:text-white">{t('navAbout', lang)}</Link></li>
                <li><Link to="/admin/dashboard" className="hover:text-white">{t('adminPanel', lang)}</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-sm font-bold text-[#F5C400]">
                {lang === 'km' ? 'ស្រុកសំខាន់ៗ' : 'Battambang Districts'}
              </h4>
              <ul className="mt-3 space-y-2 text-xs text-[#E5F3EA]/80">
                <li><Link to="/districts/battambang-city" className="hover:text-white">{lang === 'km' ? 'ក្រុងបាត់ដំបង' : 'Battambang City'}</Link></li>
                <li><Link to="/districts/banan" className="hover:text-white">{lang === 'km' ? 'ស្រុកបាណន់' : 'Banan District'}</Link></li>
                <li><Link to="/districts/ek-phnom" className="hover:text-white">{lang === 'km' ? 'ស្រុកឯកភ្នំ' : 'Ek Phnom District'}</Link></li>
                <li><Link to="/districts/samlout" className="hover:text-white">{lang === 'km' ? 'ស្រុកសំឡូត' : 'Samlout District'}</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-white/10 py-4 text-center text-xs text-[#E5F3EA]/60">
            © {new Date().getFullYear()} តោះដើរលេង (TosDerLeng) — Battambang, Cambodia
          </div>
        </footer>
      )}

      {/* Fixed Mobile Bottom Navigation (5 Tabs) */}
      <nav
        aria-label="Mobile navigation"
        className="safe-bottom fixed inset-x-0 bottom-0 z-50 border-t border-[#E6E0D0] bg-white/95 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto grid max-w-lg grid-cols-5 px-1 pt-1.5">
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-semibold transition ${
                    isActive ? 'text-[#054722]' : 'text-[#6C8073]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`flex h-7 w-11 items-center justify-center rounded-full transition ${
                        isActive ? 'bg-[#E5F3EA] text-[#054722]' : ''
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="truncate">{tab.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      </nav>

      {/* Global Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-24 left-1/2 z-[90] -translate-x-1/2 rounded-full bg-[#022B13] px-5 py-2.5 text-xs font-semibold text-white shadow-xl ring-1 ring-[#F5C400]/50 lg:bottom-8"
        >
          {toast}
        </div>
      )}
    </div>
  );
};
