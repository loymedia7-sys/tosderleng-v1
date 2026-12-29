import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity as ActivityIcon,
  Compass,
  Database,
  Eye,
  MapPin,
  MessageSquare,
  Monitor,
  Plus,
  Smartphone,
  Star,
  Users,
} from 'lucide-react';
import { AdminLayout } from './AdminLayout';
import { useApp } from '../../contexts/AppContext';
import {
  fetchAllAdminCatalog,
  seedMissingBattambangData,
} from '../../services/firestoreService';
import { fetchLivePresence, type LivePresenceSnapshot } from '../../lib/presence';
import type { Destination, Review, UserProfile } from '../../types';

export const AdminDashboardPage: React.FC = () => {
  const { refreshCatalog, showToast } = useApp();
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [presence, setPresence] = useState<LivePresenceSnapshot>({
    activeCount: 1,
    mobile: 0,
    desktop: 1,
    pages: [],
    updatedAt: new Date().toISOString(),
  });
  const [stats, setStats] = useState({
    destinations: [] as Destination[],
    activitiesCount: 0,
    subLocationsCount: 0,
    users: [] as UserProfile[],
    reviews: [] as Review[],
    servicesCount: 0,
    pendingPhotos: 0,
    openReports: 0,
  });

  const load = async (autoSeedIfEmpty = false) => {
    setLoading(true);
    try {
      let data = await fetchAllAdminCatalog();
      if (autoSeedIfEmpty && data.destinations.length === 0) {
        const added = await seedMissingBattambangData();
        if (added > 0) {
          data = await fetchAllAdminCatalog();
          await refreshCatalog();
        }
      }
      setStats({
        destinations: data.destinations,
        activitiesCount: data.activities.length,
        subLocationsCount: data.subLocations.length,
        users: data.users,
        reviews: data.reviews,
        servicesCount: data.services.length,
        pendingPhotos: data.visitorPhotos.filter((p) => p.status === 'pending').length,
        openReports: data.reports.filter((r) => r.status === 'open').length,
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(true);
  }, []);

  // Poll live Currently Visiting count every 8 seconds
  useEffect(() => {
    let active = true;
    const poll = async () => {
      const snap = await fetchLivePresence();
      if (active) setPresence(snap);
    };
    poll();
    const timer = window.setInterval(poll, 8000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      const added = await seedMissingBattambangData();
      await refreshCatalog();
      await load(false);
      showToast(
        added > 0
          ? `Stored ${added} missing web items in Firestore!`
          : 'All web places are already stored in Admin!'
      );
    } finally {
      setSeeding(false);
    }
  };

  const avgRating =
    stats.destinations.length > 0
      ? (
          stats.destinations.reduce((acc, d) => acc + (d.rating?.average || 0), 0) /
          stats.destinations.length
        ).toFixed(1)
      : '0.0';

  const totalViews = stats.destinations.reduce((acc, d) => acc + (d.viewCount || 0), 0);
  const pendingReviews = stats.reviews.filter((r) => r.status === 'pending').length;

  const mostViewed = [...stats.destinations]
    .sort((a, b) => (b.viewCount || 0) - (a.viewCount || 0))
    .slice(0, 5);
  const mostReviewed = [...stats.destinations]
    .sort((a, b) => (b.rating?.count || 0) - (a.rating?.count || 0))
    .slice(0, 5);

  return (
    <AdminLayout title="Dashboard Overview">
      <div className="space-y-6">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#054722] p-5 text-white">
          <div>
            <h2 className="text-lg font-extrabold">Welcome to តោះដើរលេង Admin</h2>
            <p className="text-xs text-[#E5F3EA]/80">
              Manage Battambang destinations, map coordinates, activities, sub-locations, photos, and visitor reviews.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/admin/settings"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/15 px-4 text-xs font-bold text-white hover:bg-white/25"
            >
              Change Hero Banner
            </Link>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeed}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/15 px-4 text-xs font-bold text-white hover:bg-white/25 disabled:opacity-50"
            >
              <Database className="h-4 w-4 text-[#F5C400]" />
              {seeding ? 'Syncing...' : 'Sync Battambang Seed Data'}
            </button>
            <Link
              to="/admin/destinations/new"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#F5C400] px-4 text-xs font-extrabold text-[#022B13]"
            >
              <Plus className="h-4 w-4" /> New Destination
            </Link>
          </div>
        </div>

        {/* KPI Cards (Including Real-Time Currently Visiting) */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[1, 2, 3, 4, 5].map((n) => (
              <div key={n} className="h-24 animate-pulse rounded-2xl bg-white ring-1 ring-[#E6E0D0]" />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {/* Live Currently Visiting KPI */}
            <div className="rounded-2xl bg-gradient-to-br from-[#F2F9F4] to-white p-4 shadow-sm ring-1 ring-emerald-500/35">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-600" />
                  </span>
                  Currently Visiting
                </span>
                <ActivityIcon className="h-5 w-5 text-emerald-700" />
              </div>
              <div className="mt-2 text-2xl font-extrabold text-[#054722]">
                {presence.activeCount}
              </div>
              <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[#43564A]">
                <span className="inline-flex items-center gap-0.5">
                  <Smartphone className="h-3 w-3" /> {presence.mobile}
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-0.5">
                  <Monitor className="h-3 w-3" /> {presence.desktop}
                </span>
                <span className="text-emerald-700 font-semibold">Live</span>
              </div>
            </div>

            {[
              { label: 'Destinations', val: stats.destinations.length, icon: MapPin, sub: `${stats.subLocationsCount} sub-locations` },
              { label: 'Activities', val: stats.activitiesCount, icon: Compass, sub: `${stats.servicesCount} food & stays` },
              { label: 'Total Views', val: totalViews.toLocaleString(), icon: Eye, sub: `${stats.users.length} registered users` },
              { label: 'Reviews & Rating', val: `${avgRating} ★`, icon: Star, sub: `${stats.reviews.length} total • ${pendingReviews} pending` },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.label}
                  className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#6C8073]">{card.label}</span>
                    <Icon className="h-5 w-5 text-[#054722]" />
                  </div>
                  <div className="mt-2 text-2xl font-extrabold text-[#111E16]">{card.val}</div>
                  <div className="mt-0.5 text-[11px] text-[#6C8073]">{card.sub}</div>
                </div>
              );
            })}
          </div>
        )}

        {/* Active Pages Right Now */}
        {presence.pages.length > 0 && (
          <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0]">
            <div className="flex items-center justify-between">
              <h3 className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-[#054722]">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Live Active Pages ({presence.activeCount} visiting now)
              </h3>
              <span className="text-[11px] text-[#6C8073]">Auto-refreshes every 8s</span>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {presence.pages.map((p) => (
                <span
                  key={p.path}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF9F5] px-3 py-1 text-xs font-semibold text-[#111E16] ring-1 ring-[#E6E0D0]"
                >
                  <span className="font-mono text-[11px] text-[#054722]">{p.path}</span>
                  <span className="rounded-full bg-[#054722] px-1.5 py-0.5 text-[10px] font-bold text-[#F5C400]">
                    {p.count}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Moderation Alerts */}
        {(pendingReviews > 0 || stats.pendingPhotos > 0 || stats.openReports > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4 text-xs text-amber-950 ring-1 ring-amber-300">
            <div className="flex items-center gap-2 font-bold">
              <MessageSquare className="h-4 w-4 text-amber-700" />
              <span>
                Moderation Queue: {pendingReviews} pending reviews • {stats.pendingPhotos} pending
                visitor photos • {stats.openReports} open reports
              </span>
            </div>
            <div className="flex gap-2">
              <Link
                to="/admin/reviews"
                className="rounded-lg bg-[#054722] px-3 py-1.5 font-bold text-white"
              >
                Review Queue
              </Link>
              <Link
                to="/admin/gallery"
                className="rounded-lg bg-white px-3 py-1.5 font-bold text-[#054722] ring-1 ring-[#E6E0D0]"
              >
                Photo Queue
              </Link>
            </div>
          </div>
        )}

        {/* Tables: Most Viewed & Most Reviewed */}
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
            <h3 className="text-sm font-extrabold text-[#111E16]">Most Viewed Destinations</h3>
            <div className="mt-3 space-y-2.5">
              {mostViewed.map((d) => (
                <Link
                  key={d.id}
                  to={`/admin/destinations/${d.id}/edit`}
                  className="flex items-center justify-between rounded-xl bg-[#FAF9F5] p-3 text-xs hover:bg-[#E5F3EA]"
                >
                  <div>
                    <div className="font-bold text-[#111E16]">{d.name.en}</div>
                    <div className="text-[#6C8073]">{d.name.km}</div>
                  </div>
                  <span className="font-extrabold text-[#054722]">
                    {(d.viewCount || 0).toLocaleString()} views
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
            <h3 className="text-sm font-extrabold text-[#111E16]">Top Reviewed Destinations</h3>
            <div className="mt-3 space-y-2.5">
              {mostReviewed.map((d) => (
                <Link
                  key={d.id}
                  to={`/admin/destinations/${d.id}/edit`}
                  className="flex items-center justify-between rounded-xl bg-[#FAF9F5] p-3 text-xs hover:bg-[#E5F3EA]"
                >
                  <div>
                    <div className="font-bold text-[#111E16]">{d.name.en}</div>
                    <div className="text-[#6C8073]">{d.status}</div>
                  </div>
                  <span className="font-extrabold text-[#054722]">
                    {d.rating?.average?.toFixed(1) || '0.0'} ★ ({d.rating?.count || 0})
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>

        {/* Registered Users Summary */}
        <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
          <div className="flex items-center justify-between">
            <h3 className="inline-flex items-center gap-2 text-sm font-extrabold text-[#111E16]">
              <Users className="h-4 w-4 text-[#054722]" /> Recent Registered Users
            </h3>
            <Link to="/admin/users" className="text-xs font-bold text-[#054722] hover:underline">
              Manage Users
            </Link>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {stats.users.slice(0, 6).map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between rounded-xl bg-[#FAF9F5] p-2.5 text-xs"
              >
                <div className="truncate">
                  <div className="truncate font-bold text-[#111E16]">{u.displayName}</div>
                  <div className="truncate text-[#6C8073]">{u.email}</div>
                </div>
                <span className="rounded-full bg-[#E5F3EA] px-2 py-0.5 text-[10px] font-bold uppercase text-[#054722]">
                  {u.role}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
};
