import React, { useState } from 'react';
import { Link, NavLink, Navigate } from 'react-router-dom';
import {
  BedDouble,
  Compass,
  FolderTree,
  Globe,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  MapPin,
  Menu,
  MessageSquare,
  Route as RouteIcon,
  Settings,
  Shield,
  Users,
  Utensils,
  X,
  ExternalLink,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

const ADMIN_NAV = [
  { to: '/admin/dashboard', label: { km: 'ផ្ទាំងគ្រប់គ្រង', en: 'Dashboard' }, icon: LayoutDashboard },
  { to: '/admin/destinations', label: { km: 'តំបន់ទេសចរណ៍', en: 'Destinations' }, icon: MapPin },
  { to: '/admin/activities', label: { km: 'សកម្មភាពគួរធ្វើ', en: 'Activities' }, icon: Compass },
  { to: '/admin/sub-locations', label: { km: 'ទីកន្លែងតូចៗនៅខាងក្នុង', en: 'Sub-Locations' }, icon: MapIcon },
  { to: '/admin/categories', label: { km: 'ប្រភេទទីកន្លែង', en: 'Categories' }, icon: FolderTree },
  { to: '/admin/districts', label: { km: 'ស្រុក / ក្រុង', en: 'Districts' }, icon: MapPin },
  { to: '/admin/food', label: { km: 'អាហារ និងភោជនីយដ្ឋាន', en: 'Food & Dining' }, icon: Utensils },
  { to: '/admin/accommodations', label: { km: 'កន្លែងស្នាក់នៅ', en: 'Stays' }, icon: BedDouble },
  { to: '/admin/itineraries', label: { km: 'ផែនការដំណើរកម្សាន្ត', en: 'Itineraries' }, icon: RouteIcon },
  { to: '/admin/reviews', label: { km: 'មតិ និងរបាយការណ៍', en: 'Reviews & Reports' }, icon: MessageSquare },
  { to: '/admin/gallery', label: { km: 'កម្រងរូបភាព', en: 'Photo Gallery' }, icon: ImageIcon },
  { to: '/admin/users', label: { km: 'អ្នកប្រើប្រាស់', en: 'Users' }, icon: Users },
  { to: '/admin/settings', label: { km: 'ការកំណត់', en: 'Settings' }, icon: Settings },
];

export const AdminLayout: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => {
  const { lang, setLang, firebaseUser, profile, authLoading, isAdmin, signOut } = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F5]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#054722] border-t-transparent" />
      </div>
    );
  }

  if (!firebaseUser || !isAdmin) {
    return <Navigate to="/admin/login" replace />;
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#022B13] text-white">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <div className="flex items-center gap-2.5">
          <img src="/app-icon-96.png" alt="TosDerLeng" className="h-9 w-9 rounded-xl" />
          <div>
            <div className="text-sm font-extrabold">
              {lang === 'km' ? 'តោះដើរលេង' : 'TosDerLeng'}
            </div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#F5C400]">
              {lang === 'km' ? 'ប្រព័ន្ធគ្រប់គ្រង Admin' : 'Admin Console'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-white/70 lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {ADMIN_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                `flex min-h-[42px] items-center gap-2.5 rounded-xl px-3 text-xs font-semibold transition ${
                  isActive
                    ? 'bg-[#F5C400] font-bold text-[#022B13]'
                    : 'text-[#E5F3EA]/80 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{item.label[lang]}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="space-y-1.5 border-t border-white/10 p-3">
        <Link
          to="/"
          className="flex min-h-[40px] items-center gap-2 rounded-xl bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/15"
        >
          <ExternalLink className="h-4 w-4 text-[#F5C400]" />
          <span>{lang === 'km' ? 'មើលគេហទំព័រ' : 'View Public Site'}</span>
        </Link>
        <button
          type="button"
          onClick={signOut}
          className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 text-xs font-semibold text-rose-300 hover:bg-white/10"
        >
          <LogOut className="h-4 w-4" />
          <span>{lang === 'km' ? 'ចាកចេញ' : 'Sign Out'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FAF9F5] text-[#111E16]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shadow-2xl">{sidebarContent}</div>
          <div className="flex-1 bg-black/50" onClick={() => setDrawerOpen(false)} />
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b border-[#E6E0D0] bg-white/95 px-3 backdrop-blur sm:px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FAF9F5] text-[#054722] ring-1 ring-[#E6E0D0] lg:hidden"
              aria-label={lang === 'km' ? 'បើកម៉ឺនុយ' : 'Open menu'}
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate text-base font-extrabold text-[#111E16] sm:text-lg">{title}</h1>
          </div>

          <div className="flex shrink-0 items-center gap-2 text-xs">
            {/* Khmer / English Switcher */}
            <div
              className="inline-flex items-center rounded-full bg-[#FAF9F5] p-0.5 ring-1 ring-[#E6E0D0]"
              role="group"
              aria-label="Language switch"
            >
              <Globe className="ml-2 mr-1 hidden h-3.5 w-3.5 text-[#054722] sm:block" />
              <button
                type="button"
                onClick={() => setLang('km')}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                  lang === 'km'
                    ? 'bg-[#054722] text-white shadow-xs'
                    : 'text-[#43564A] hover:text-[#054722]'
                }`}
              >
                ខ្មែរ
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                  lang === 'en'
                    ? 'bg-[#054722] text-white shadow-xs'
                    : 'text-[#43564A] hover:text-[#054722]'
                }`}
              >
                EN
              </button>
            </div>

            <span className="hidden items-center gap-1 rounded-full bg-[#E5F3EA] px-3 py-1 font-bold text-[#054722] sm:inline-flex">
              <Shield className="h-3.5 w-3.5 shrink-0" />
              <span className="max-w-[160px] truncate">{profile?.email}</span>
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
};
