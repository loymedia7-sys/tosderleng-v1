import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity as ActivityIcon,
  Calendar,
  Compass,
  Database,
  Eye,
  LogIn,
  MapPin,
  MessageSquare,
  Monitor,
  Plus,
  RefreshCw,
  Smartphone,
  Star,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { AdminLayout } from './AdminLayout';
import { useApp } from '../../contexts/AppContext';
import {
  fetchAllAdminCatalog,
  seedMissingBattambangData,
} from '../../services/firestoreService';
import { fetchLivePresence, type LivePresenceSnapshot } from '../../lib/presence';
import {
  computeDashboardAnalytics,
  formatShortDateLabel,
  getCambodiaDateKey,
  getRelativeCambodiaDateKey,
} from '../../lib/analyticsDates';
import type { AuthEvent, Destination, Review, UserProfile, VisitLog } from '../../types';

type ChartMetric = 'visits' | 'logins' | 'registers';

export const AdminDashboardPage: React.FC = () => {
  const { lang, refreshCatalog, showToast } = useApp();
  const isKm = lang === 'km';
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [chartMetric, setChartMetric] = useState<ChartMetric>('visits');
  const [customDate, setCustomDate] = useState(() => getRelativeCambodiaDateKey(2));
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
    visitLogs: [] as VisitLog[],
    authEvents: [] as AuthEvent[],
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
        visitLogs: data.visitLogs,
        authEvents: data.authEvents,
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
          ? isKm
            ? `បានបញ្ចូលទិន្នន័យបាត់ដំបងចំនួន ${added} ទៅក្នុង Firestore!`
            : `Stored ${added} missing web items in Firestore!`
          : isKm
          ? 'ទិន្នន័យទីកន្លែងទាំងអស់មាននៅក្នុង Admin រួចហើយ!'
          : 'All web places are already stored in Admin!'
      );
    } finally {
      setSeeding(false);
    }
  };

  const timeAnalytics = useMemo(
    () =>
      computeDashboardAnalytics({
        visitLogs: stats.visitLogs,
        authEvents: stats.authEvents,
        users: stats.users,
        customDate,
      }),
    [stats.visitLogs, stats.authEvents, stats.users, customDate]
  );

  const chartMax = useMemo(() => {
    const vals = timeAnalytics.last14Days.map((d) => d[chartMetric]);
    return Math.max(1, ...vals);
  }, [timeAnalytics.last14Days, chartMetric]);

  const sortedUsers = useMemo(
    () =>
      [...stats.users].sort((a, b) =>
        (b.lastLoginAt || b.createdAt || '').localeCompare(a.lastLoginAt || a.createdAt || '')
      ),
    [stats.users]
  );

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

  const renderDeltaBadge = (delta: number) => {
    if (delta === 0) {
      return (
        <span className="rounded-full bg-[#FAF9F5] px-2 py-0.5 text-[10px] font-bold text-[#6C8073] ring-1 ring-[#E6E0D0]">
          {isKm ? 'ស្មើនឹងម្សិលមិញ' : 'Same as yesterday'}
        </span>
      );
    }
    const positive = delta > 0;
    return (
      <span
        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
          positive
            ? 'bg-emerald-100 text-emerald-800'
            : 'bg-amber-100 text-amber-800'
        }`}
      >
        {positive ? `+${delta}` : delta} {isKm ? 'ធៀបនឹងម្សិលមិញ' : 'vs yesterday'}
      </span>
    );
  };

  return (
    <AdminLayout title={isKm ? 'ផ្ទាំងគ្រប់គ្រងទូទៅ' : 'Dashboard Overview'}>
      <div className="space-y-6">
        {/* Top Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#054722] p-5 text-white">
          <div>
            <h2 className="text-lg font-extrabold">
              {isKm ? 'សូមស្វាគមន៍មកកាន់ប្រព័ន្ធគ្រប់គ្រង តោះដើរលេង' : 'Welcome to តោះដើរលេង Admin'}
            </h2>
            <p className="text-xs text-[#E5F3EA]/80">
              {isKm
                ? 'គ្រប់គ្រងតំបន់ទេសចរណ៍ខេត្តបាត់ដំបង ទីតាំងផែនទី សកម្មភាពគួរធ្វើ ទីកន្លែងតូចៗ រូបភាព និងស្ថិតិអ្នកចូលទស្សនា។'
                : 'Manage Battambang destinations, map coordinates, activities, sub-locations, photos, and visitor analytics.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => load(false)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/15 px-3.5 text-xs font-bold text-white hover:bg-white/25 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              {isKm ? 'ផ្ទុកឡើងវិញ' : 'Refresh'}
            </button>
            <Link
              to="/admin/settings"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/15 px-4 text-xs font-bold text-white hover:bg-white/25"
            >
              {isKm ? 'ប្ដូររូបភាព Hero' : 'Change Hero Banner'}
            </Link>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeed}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-white/15 px-4 text-xs font-bold text-white hover:bg-white/25 disabled:opacity-50"
            >
              <Database className="h-4 w-4 text-[#F5C400]" />
              {seeding
                ? isKm
                  ? 'កំពុងធ្វើសមកាលកម្ម...'
                  : 'Syncing...'
                : isKm
                ? 'ធ្វើសមកាលកម្មទិន្នន័យ'
                : 'Sync Battambang Seed Data'}
            </button>
            <Link
              to="/admin/destinations/new"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#F5C400] px-4 text-xs font-extrabold text-[#022B13]"
            >
              <Plus className="h-4 w-4" /> {isKm ? 'បន្ថែមទីកន្លែងថ្មី' : 'New Destination'}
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
                  {isKm ? 'កំពុងទស្សនាផ្ទាល់' : 'Currently Visiting'}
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
                <span className="font-semibold text-emerald-700">
                  {isKm ? 'ផ្ទាល់' : 'Live'}
                </span>
              </div>
            </div>

            {[
              {
                label: isKm ? 'តំបន់ទេសចរណ៍' : 'Destinations',
                val: stats.destinations.length,
                icon: MapPin,
                sub: isKm
                  ? `${stats.subLocationsCount} ទីកន្លែងតូចៗនៅខាងក្នុង`
                  : `${stats.subLocationsCount} sub-locations`,
              },
              {
                label: isKm ? 'សកម្មភាពគួរធ្វើ' : 'Activities',
                val: stats.activitiesCount,
                icon: Compass,
                sub: isKm
                  ? `${stats.servicesCount} អាហារ និងស្នាក់នៅ`
                  : `${stats.servicesCount} food & stays`,
              },
              {
                label: isKm ? 'ចំនួនចូលមើលសរុប' : 'Total Views',
                val: totalViews.toLocaleString(),
                icon: Eye,
                sub: isKm
                  ? `${stats.users.length} អ្នកប្រើប្រាស់ចុះឈ្មោះ`
                  : `${stats.users.length} registered users`,
              },
              {
                label: isKm ? 'មតិយោបល់ និងពិន្ទុ' : 'Reviews & Rating',
                val: `${avgRating} ★`,
                icon: Star,
                sub: isKm
                  ? `សរុប ${stats.reviews.length} • រង់ចាំ ${pendingReviews}`
                  : `${stats.reviews.length} total • ${pendingReviews} pending`,
              },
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
            <div className="flex items-center justify-between gap-2">
              <h3 className="inline-flex items-center gap-2 text-xs font-extrabold tracking-wide text-[#054722]">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                {isKm
                  ? `ទំព័រដែលកំពុងមានអ្នកមើល (${presence.activeCount} នាក់)`
                  : `Live Active Pages (${presence.activeCount} visiting now)`}
              </h3>
              <span className="text-[11px] text-[#6C8073]">
                {isKm ? 'ធ្វើបច្ចុប្បន្នភាពរៀងរាល់ ៨ វិនាទី' : 'Auto-refreshes every 8s'}
              </span>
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

        {/* Visits, Registrations & Logins Analytics (Today / Yesterday / 7d / 30d / All Time / Any Date) */}
        <section className="space-y-4 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-[#E6E0D0] sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="inline-flex items-center gap-2 text-base font-extrabold text-[#111E16]">
                <TrendingUp className="h-4.5 w-4.5 text-[#054722]" />
                {isKm ? 'អ្នកចូលទស្សនា ការចុះឈ្មោះ និងការចូលគណនី' : 'Visits, Registrations & Logins'}
              </h3>
              <p className="text-[11px] text-[#6C8073]">
                {isKm
                  ? `ថ្ងៃនេះ (${timeAnalytics.todayKey}) • ម្សិលមិញ (${timeAnalytics.yesterdayKey}) • ម៉ោងកម្ពុជា (UTC+7)`
                  : `Today (${timeAnalytics.todayKey}) • Yesterday (${timeAnalytics.yesterdayKey}) • Cambodia Time (UTC+7)`}
              </p>
            </div>

            {/* Any-Date Lookup */}
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-[#FAF9F5] px-3 py-2 ring-1 ring-[#E6E0D0]">
              <Calendar className="h-4 w-4 text-[#054722]" />
              <label htmlFor="analytics-custom-date" className="text-xs font-bold text-[#43564A]">
                {isKm ? 'ពិនិត្យថ្ងៃទី៖' : 'Check Date:'}
              </label>
              <input
                id="analytics-custom-date"
                type="date"
                max={timeAnalytics.todayKey}
                value={customDate}
                onChange={(e) => setCustomDate(e.target.value)}
                className="rounded-lg bg-white px-2 py-1 text-xs font-semibold text-[#111E16] ring-1 ring-[#E6E0D0]"
              />
              <div className="flex items-center gap-2 pl-1 text-[11px] font-bold">
                <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-emerald-900">
                  {timeAnalytics.visits.customDate} {isKm ? 'ទស្សនា' : 'visits'}
                </span>
                <span className="rounded-md bg-sky-100 px-2 py-0.5 text-sky-900">
                  {timeAnalytics.registers.customDate} {isKm ? 'ចុះឈ្មោះ' : 'reg'}
                </span>
                <span className="rounded-md bg-amber-100 px-2 py-0.5 text-amber-900">
                  {timeAnalytics.logins.customDate} {isKm ? 'ចូលគណនី' : 'login'}
                </span>
              </div>
            </div>
          </div>

          {/* 3 Main Analytics Cards: Visits | Registrations | Logins */}
          <div className="grid gap-4 lg:grid-cols-3">
            {[
              {
                key: 'visits' as const,
                title: isKm ? 'អ្នកចូលទស្សនាគេហទំព័រ' : 'Website Visits',
                subTitle: isKm ? 'Website Visits' : 'អ្នកចូលទស្សនា',
                icon: Eye,
                accentBg: 'bg-emerald-50',
                accentText: 'text-emerald-800',
                accentRing: 'ring-emerald-200',
                metric: timeAnalytics.visits,
                extraToday: isKm
                  ? `ទូរស័ព្ទ ${timeAnalytics.visitsTodayDevice.mobile} • កុំព្យូទ័រ ${timeAnalytics.visitsTodayDevice.desktop}`
                  : `${timeAnalytics.visitsTodayDevice.mobile} mobile • ${timeAnalytics.visitsTodayDevice.desktop} desktop`,
              },
              {
                key: 'registers' as const,
                title: isKm ? 'ការចុះឈ្មោះថ្មី' : 'New Registrations',
                subTitle: isKm ? 'New Registrations' : 'ចុះឈ្មោះថ្មី',
                icon: UserPlus,
                accentBg: 'bg-sky-50',
                accentText: 'text-sky-800',
                accentRing: 'ring-sky-200',
                metric: timeAnalytics.registers,
                extraToday: isKm ? 'គណនីថ្មីដែលបានបង្កើត' : 'New accounts created',
              },
              {
                key: 'logins' as const,
                title: isKm ? 'ការចូលគណនី (Login)' : 'User Logins',
                subTitle: isKm ? 'User Logins' : 'ចូលគណនី (Login)',
                icon: LogIn,
                accentBg: 'bg-amber-50',
                accentText: 'text-amber-900',
                accentRing: 'ring-amber-200',
                metric: timeAnalytics.logins,
                extraToday: isKm ? 'អ្នកចូលគណនីប្រចាំថ្ងៃ' : 'Unique signed-in users/day',
              },
            ].map((block) => {
              const Icon = block.icon;
              return (
                <div
                  key={block.key}
                  className="flex flex-col rounded-2xl bg-[#FAF9F5] p-4 ring-1 ring-[#E6E0D0]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-extrabold text-[#111E16]">{block.title}</div>
                      <div className="text-[11px] font-semibold text-[#6C8073]">{block.subTitle}</div>
                    </div>
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ring-1 ${block.accentBg} ${block.accentText} ${block.accentRing}`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                  </div>

                  {/* Today & Yesterday Highlight */}
                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <div className="rounded-xl bg-white p-3 ring-1 ring-[#E6E0D0]">
                      <div className="text-[11px] font-bold text-[#054722]">
                        {isKm ? 'ថ្ងៃនេះ' : 'Today'}
                      </div>
                      <div className="mt-1 text-2xl font-extrabold text-[#111E16]">
                        {block.metric.today.toLocaleString()}
                      </div>
                      <div className="mt-1">{renderDeltaBadge(block.metric.deltaVsYesterday)}</div>
                    </div>

                    <div className="rounded-xl bg-white p-3 ring-1 ring-[#E6E0D0]">
                      <div className="text-[11px] font-bold text-[#6C8073]">
                        {isKm ? 'ម្សិលមិញ' : 'Yesterday'}
                      </div>
                      <div className="mt-1 text-2xl font-extrabold text-[#43564A]">
                        {block.metric.yesterday.toLocaleString()}
                      </div>
                      <div className="mt-1 truncate text-[10px] text-[#6C8073]">{block.extraToday}</div>
                    </div>
                  </div>

                  {/* 7 Days / 30 Days / All Time Strip */}
                  <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-xl bg-white px-2 py-2 ring-1 ring-[#E6E0D0]">
                      <div className="text-[10px] font-semibold text-[#6C8073]">
                        {isKm ? '៧ ថ្ងៃចុងក្រោយ' : 'Last 7 Days'}
                      </div>
                      <div className="mt-0.5 text-sm font-extrabold text-[#111E16]">
                        {block.metric.last7Days.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white px-2 py-2 ring-1 ring-[#E6E0D0]">
                      <div className="text-[10px] font-semibold text-[#6C8073]">
                        {isKm ? '៣០ ថ្ងៃចុងក្រោយ' : 'Last 30 Days'}
                      </div>
                      <div className="mt-0.5 text-sm font-extrabold text-[#111E16]">
                        {block.metric.last30Days.toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white px-2 py-2 ring-1 ring-[#E6E0D0]">
                      <div className="text-[10px] font-semibold text-[#6C8073]">
                        {isKm ? 'សរុបទាំងអស់' : 'All Time'}
                      </div>
                      <div className="mt-0.5 text-sm font-extrabold text-[#054722]">
                        {block.metric.allTime.toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 14-Day Visual Trend Bar Chart */}
          <div className="rounded-2xl bg-[#FAF9F5] p-4 ring-1 ring-[#E6E0D0]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-[#111E16]">
                {isKm
                  ? 'និន្នាការ ១៤ ថ្ងៃចុងក្រោយ (ម៉ោងកម្ពុជា)'
                  : 'Last 14 Days Trend (Cambodia Time)'}
              </div>
              <div className="flex gap-1 rounded-xl bg-white p-1 ring-1 ring-[#E6E0D0]">
                {(
                  [
                    ['visits', isKm ? 'ចូលទស្សនា' : 'Visits'],
                    ['registers', isKm ? 'ចុះឈ្មោះ' : 'Registrations'],
                    ['logins', isKm ? 'ចូលគណនី' : 'Logins'],
                  ] as const
                ).map(([mKey, mLabel]) => (
                  <button
                    key={mKey}
                    type="button"
                    onClick={() => setChartMetric(mKey)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      chartMetric === mKey
                        ? 'bg-[#054722] text-white'
                        : 'text-[#6C8073] hover:text-[#111E16]'
                    }`}
                  >
                    {mLabel}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 overflow-x-auto pb-1">
              <div className="grid h-36 min-w-[440px] grid-cols-[repeat(14,minmax(0,1fr))] items-end gap-1.5 sm:gap-2">
                {timeAnalytics.last14Days.map((day) => {
                  const value = day[chartMetric];
                  const pct = value > 0 ? Math.max(10, Math.round((value / chartMax) * 100)) : 4;
                  const isToday = day.date === timeAnalytics.todayKey;
                  const barColor =
                    chartMetric === 'visits'
                      ? isToday
                        ? 'bg-[#054722]'
                        : 'bg-emerald-500/80'
                      : chartMetric === 'registers'
                      ? isToday
                        ? 'bg-sky-700'
                        : 'bg-sky-500/80'
                      : isToday
                      ? 'bg-amber-600'
                      : 'bg-amber-400/85';

                  return (
                    <button
                      key={day.date}
                      type="button"
                      onClick={() => setCustomDate(day.date)}
                      title={`${day.date}: ${day.visits} visits, ${day.registers} reg, ${day.logins} logins`}
                      className="group flex h-full flex-col items-center justify-end gap-1"
                    >
                      <span className="text-[10px] font-bold text-[#43564A]">
                        {value > 0 ? value : ''}
                      </span>
                      <div className="flex w-full flex-1 items-end">
                        <div
                          className={`w-full rounded-t-md transition-all group-hover:opacity-90 ${
                            value === 0 ? 'bg-[#E6E0D0]/70' : barColor
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span
                        className={`truncate text-[9px] font-semibold ${
                          isToday ? 'font-extrabold text-[#054722]' : 'text-[#6C8073]'
                        }`}
                      >
                        {isToday
                          ? isKm
                            ? 'ថ្ងៃនេះ'
                            : 'Today'
                          : day.label.replace(' ', '\u00A0').slice(0, 6)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Daily Breakdown Table (Newest First) */}
          <div className="overflow-x-auto rounded-2xl ring-1 ring-[#E6E0D0]">
            <table className="w-full min-w-[520px] text-left text-xs">
              <thead className="bg-[#FAF9F5] text-[11px] font-extrabold text-[#43564A]">
                <tr>
                  <th className="px-3.5 py-2.5">{isKm ? 'កាលបរិច្ឆេទ' : 'Date'}</th>
                  <th className="px-3.5 py-2.5">{isKm ? 'ចូលទស្សនា' : 'Visits'}</th>
                  <th className="px-3.5 py-2.5">
                    {isKm ? 'ទូរស័ព្ទ / កុំព្យូទ័រ' : 'Mobile / Desktop'}
                  </th>
                  <th className="px-3.5 py-2.5">{isKm ? 'ចុះឈ្មោះថ្មី' : 'Registrations'}</th>
                  <th className="px-3.5 py-2.5">{isKm ? 'ចូលគណនី' : 'Logins'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EFE6] bg-white">
                {[...timeAnalytics.last14Days]
                  .reverse()
                  .slice(0, 7)
                  .map((day) => {
                    const tag =
                      day.date === timeAnalytics.todayKey
                        ? isKm
                          ? 'ថ្ងៃនេះ'
                          : 'Today'
                        : day.date === timeAnalytics.yesterdayKey
                        ? isKm
                          ? 'ម្សិលមិញ'
                          : 'Yesterday'
                        : formatShortDateLabel(day.date);
                    return (
                      <tr key={day.date} className="hover:bg-[#FAF9F5]">
                        <td className="px-3.5 py-2.5 font-bold text-[#111E16]">
                          <span>{tag}</span>
                          <span className="ml-2 font-mono text-[10px] font-normal text-[#6C8073]">
                            {day.date}
                          </span>
                        </td>
                        <td className="px-3.5 py-2.5 font-extrabold text-[#054722]">
                          {day.visits}
                        </td>
                        <td className="px-3.5 py-2.5 text-[#6C8073]">
                          {isKm
                            ? `ទូរស័ព្ទ ${day.mobileVisits} • កុំព្យូទ័រ ${day.desktopVisits}`
                            : `${day.mobileVisits} mobile • ${day.desktopVisits} desktop`}
                        </td>
                        <td className="px-3.5 py-2.5 font-bold text-sky-700">{day.registers}</td>
                        <td className="px-3.5 py-2.5 font-bold text-amber-800">{day.logins}</td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Moderation Alerts */}
        {(pendingReviews > 0 || stats.pendingPhotos > 0 || stats.openReports > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-amber-50 p-4 text-xs text-amber-950 ring-1 ring-amber-300">
            <div className="flex items-center gap-2 font-bold">
              <MessageSquare className="h-4 w-4 text-amber-700" />
              <span>
                {isKm
                  ? `រង់ចាំការត្រួតពិនិត្យ៖ មតិយោបល់ ${pendingReviews} • រូបភាពអ្នកទេសចរ ${stats.pendingPhotos} • របាយការណ៍ ${stats.openReports}`
                  : `Moderation Queue: ${pendingReviews} pending reviews • ${stats.pendingPhotos} pending visitor photos • ${stats.openReports} open reports`}
              </span>
            </div>
            <div className="flex gap-2">
              <Link
                to="/admin/reviews"
                className="rounded-lg bg-[#054722] px-3 py-1.5 font-bold text-white"
              >
                {isKm ? 'ពិនិត្យមតិយោបល់' : 'Review Queue'}
              </Link>
              <Link
                to="/admin/gallery"
                className="rounded-lg bg-white px-3 py-1.5 font-bold text-[#054722] ring-1 ring-[#E6E0D0]"
              >
                {isKm ? 'ពិនិត្យរូបភាព' : 'Photo Queue'}
              </Link>
            </div>
          </div>
        )}

        {/* Tables: Most Viewed & Most Reviewed */}
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
            <h3 className="text-sm font-extrabold text-[#111E16]">
              {isKm ? 'តំបន់ទេសចរណ៍ដែលមានអ្នកមើលច្រើនបំផុត' : 'Most Viewed Destinations'}
            </h3>
            <div className="mt-3 space-y-2.5">
              {mostViewed.map((d) => (
                <Link
                  key={d.id}
                  to={`/admin/destinations/${d.id}/edit`}
                  className="flex items-center justify-between rounded-xl bg-[#FAF9F5] p-3 text-xs hover:bg-[#E5F3EA]"
                >
                  <div>
                    <div className="font-bold text-[#111E16]">
                      {isKm ? d.name.km || d.name.en : d.name.en}
                    </div>
                    <div className="text-[#6C8073]">
                      {isKm ? d.name.en : d.name.km}
                    </div>
                  </div>
                  <span className="font-extrabold text-[#054722]">
                    {(d.viewCount || 0).toLocaleString()} {isKm ? 'ដង' : 'views'}
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-[#E6E0D0]">
            <h3 className="text-sm font-extrabold text-[#111E16]">
              {isKm ? 'តំបន់ទេសចរណ៍ដែលមានមតិច្រើនបំផុត' : 'Top Reviewed Destinations'}
            </h3>
            <div className="mt-3 space-y-2.5">
              {mostReviewed.map((d) => (
                <Link
                  key={d.id}
                  to={`/admin/destinations/${d.id}/edit`}
                  className="flex items-center justify-between rounded-xl bg-[#FAF9F5] p-3 text-xs hover:bg-[#E5F3EA]"
                >
                  <div>
                    <div className="font-bold text-[#111E16]">
                      {isKm ? d.name.km || d.name.en : d.name.en}
                    </div>
                    <div className="text-[#6C8073]">
                      {isKm
                        ? d.status === 'published'
                          ? 'បានបោះពុម្ព'
                          : 'ព្រាង'
                        : d.status}
                    </div>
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
              <Users className="h-4 w-4 text-[#054722]" />
              {isKm ? 'អ្នកប្រើប្រាស់ចុះឈ្មោះ និងចូលប្រើថ្មីៗ' : 'Recent Registered & Active Users'}
            </h3>
            <Link to="/admin/users" className="text-xs font-bold text-[#054722] hover:underline">
              {isKm ? 'គ្រប់គ្រងអ្នកប្រើប្រាស់' : 'Manage Users'}
            </Link>
          </div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {sortedUsers.slice(0, 6).map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF9F5] p-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="truncate font-bold text-[#111E16]">{u.displayName}</div>
                  <div className="truncate text-[#6C8073]">{u.email}</div>
                  <div className="mt-0.5 text-[10px] text-[#6C8073]">
                    {isKm ? 'ចុះឈ្មោះ' : 'Joined'}: {getCambodiaDateKey(u.createdAt) || '—'}
                    {u.lastLoginAt
                      ? ` • ${isKm ? 'ចូលចុងក្រោយ' : 'Login'}: ${getCambodiaDateKey(u.lastLoginAt)}`
                      : ''}
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-[#E5F3EA] px-2 py-0.5 text-[10px] font-bold uppercase text-[#054722]">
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
