import React, { useState } from 'react';
import { Link, NavLink, Navigate } from 'react-router-dom';
import {
  BedDouble,
  Compass,
  FolderTree,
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
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/destinations', label: 'Destinations', icon: MapPin },
  { to: '/admin/activities', label: 'Activities', icon: Compass },
  { to: '/admin/sub-locations', label: 'Sub-Locations', icon: MapIcon },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree },
  { to: '/admin/districts', label: 'Districts', icon: MapPin },
  { to: '/admin/food', label: 'Food & Dining', icon: Utensils },
  { to: '/admin/accommodations', label: 'Stays', icon: BedDouble },
  { to: '/admin/itineraries', label: 'Itineraries', icon: RouteIcon },
  { to: '/admin/reviews', label: 'Reviews & Reports', icon: MessageSquare },
  { to: '/admin/gallery', label: 'Photo Gallery', icon: ImageIcon },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
];

export const AdminLayout: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => {
  const { firebaseUser, profile, authLoading, isAdmin, signOut } = useApp();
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
            <div className="text-sm font-extrabold">TosDerLeng</div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#F5C400]">
              Admin Console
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
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3 space-y-1.5">
        <Link
          to="/"
          className="flex min-h-[40px] items-center gap-2 rounded-xl bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/15"
        >
          <ExternalLink className="h-4 w-4 text-[#F5C400]" />
          <span>View Public Site</span>
        </Link>
        <button
          type="button"
          onClick={signOut}
          className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 text-xs font-semibold text-rose-300 hover:bg-white/10"
        >
          <LogOut className="h-4 w-4" />
          <span>Sign Out</span>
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
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E6E0D0] bg-white/95 px-4 backdrop-blur lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FAF9F5] text-[#054722] ring-1 ring-[#E6E0D0] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-lg font-extrabold text-[#111E16]">{title}</h1>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#E5F3EA] px-3 py-1 font-bold text-[#054722]">
              <Shield className="h-3.5 w-3.5" />
              {profile?.email}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
};
