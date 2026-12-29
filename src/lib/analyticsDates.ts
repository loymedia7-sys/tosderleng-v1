import type { AuthEvent, UserProfile, VisitLog } from '../types';

export const CAMBODIA_TIMEZONE = 'Asia/Phnom_Penh';

const cambodiaDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: CAMBODIA_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const shortLabelFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

/**
 * Returns a YYYY-MM-DD calendar date key in Cambodia timezone (UTC+7).
 */
export function getCambodiaDateKey(input?: Date | string): string {
  if (!input) return cambodiaDateFormatter.format(new Date());
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    return input;
  }
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '';
  return cambodiaDateFormatter.format(d);
}

/**
 * Returns YYYY-MM-DD in Cambodia timezone offset by `daysAgo` days (0 = today, 1 = yesterday).
 */
export function getRelativeCambodiaDateKey(daysAgo: number): string {
  const now = new Date();
  const shifted = new Date(now.getTime() - daysAgo * 86_400_000);
  return cambodiaDateFormatter.format(shifted);
}

export function formatShortDateLabel(dateKey: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-').map(Number);
  return shortLabelFormatter.format(new Date(Date.UTC(y, m - 1, d)));
}

export interface PeriodMetric {
  today: number;
  yesterday: number;
  last7Days: number;
  last30Days: number;
  allTime: number;
  customDate: number;
  deltaVsYesterday: number;
}

export interface DailyActivityRow {
  date: string;
  label: string;
  visits: number;
  mobileVisits: number;
  desktopVisits: number;
  registers: number;
  logins: number;
}

export interface DashboardTimeAnalytics {
  todayKey: string;
  yesterdayKey: string;
  customDateKey: string;
  visits: PeriodMetric;
  registers: PeriodMetric;
  logins: PeriodMetric;
  visitsTodayDevice: { mobile: number; desktop: number };
  visitsYesterdayDevice: { mobile: number; desktop: number };
  last14Days: DailyActivityRow[];
}

function emptyMetric(): PeriodMetric {
  return {
    today: 0,
    yesterday: 0,
    last7Days: 0,
    last30Days: 0,
    allTime: 0,
    customDate: 0,
    deltaVsYesterday: 0,
  };
}

function countByPeriods(
  dateKeys: string[],
  todayKey: string,
  yesterdayKey: string,
  last7Start: string,
  last30Start: string,
  customDateKey: string
): PeriodMetric {
  const metric = emptyMetric();
  for (const dk of dateKeys) {
    if (!dk) continue;
    metric.allTime++;
    if (dk === todayKey) metric.today++;
    if (dk === yesterdayKey) metric.yesterday++;
    if (dk >= last7Start && dk <= todayKey) metric.last7Days++;
    if (dk >= last30Start && dk <= todayKey) metric.last30Days++;
    if (customDateKey && dk === customDateKey) metric.customDate++;
  }
  metric.deltaVsYesterday = metric.today - metric.yesterday;
  return metric;
}

export function computeDashboardAnalytics(params: {
  visitLogs: VisitLog[];
  authEvents: AuthEvent[];
  users: UserProfile[];
  customDate?: string;
}): DashboardTimeAnalytics {
  const todayKey = getRelativeCambodiaDateKey(0);
  const yesterdayKey = getRelativeCambodiaDateKey(1);
  const last7Start = getRelativeCambodiaDateKey(6);
  const last30Start = getRelativeCambodiaDateKey(29);
  const customDateKey =
    params.customDate && /^\d{4}-\d{2}-\d{2}$/.test(params.customDate)
      ? params.customDate
      : yesterdayKey;

  // 1. Visits (deduplicated by visitId)
  const uniqueVisits = new Map<string, VisitLog>();
  for (const v of params.visitLogs) {
    const dateKey = getCambodiaDateKey(v.date || v.createdAt);
    if (!dateKey) continue;
    const key = v.id || `${dateKey}_${v.sessionId}`;
    if (!uniqueVisits.has(key)) {
      uniqueVisits.set(key, { ...v, date: dateKey });
    }
  }
  const visitList = Array.from(uniqueVisits.values());
  const visits = countByPeriods(
    visitList.map((v) => v.date),
    todayKey,
    yesterdayKey,
    last7Start,
    last30Start,
    customDateKey
  );

  const visitsTodayDevice = { mobile: 0, desktop: 0 };
  const visitsYesterdayDevice = { mobile: 0, desktop: 0 };
  for (const v of visitList) {
    if (v.date === todayKey) {
      if (v.device === 'mobile') visitsTodayDevice.mobile++;
      else visitsTodayDevice.desktop++;
    } else if (v.date === yesterdayKey) {
      if (v.device === 'mobile') visitsYesterdayDevice.mobile++;
      else visitsYesterdayDevice.desktop++;
    }
  }

  // 2. Registrations (deduplicated by userId across users.createdAt + authEvents[register])
  const registerByUser = new Map<string, string>();
  for (const u of params.users) {
    const dk = getCambodiaDateKey(u.createdAt);
    if (u.id && dk) registerByUser.set(u.id, dk);
  }
  for (const ev of params.authEvents) {
    if (ev.type !== 'register') continue;
    const dk = getCambodiaDateKey(ev.date || ev.createdAt);
    if (ev.userId && dk && !registerByUser.has(ev.userId)) {
      registerByUser.set(ev.userId, dk);
    }
  }
  const registerDates = Array.from(registerByUser.values());
  const registers = countByPeriods(
    registerDates,
    todayKey,
    yesterdayKey,
    last7Start,
    last30Start,
    customDateKey
  );

  // 3. Logins (deduplicated by date + userId across authEvents[login] + users.lastLoginAt)
  const loginPairs = new Set<string>();
  for (const ev of params.authEvents) {
    if (ev.type !== 'login') continue;
    const dk = getCambodiaDateKey(ev.date || ev.createdAt);
    if (ev.userId && dk) loginPairs.add(`${dk}|${ev.userId}`);
  }
  for (const u of params.users) {
    const loginDk = getCambodiaDateKey(u.lastLoginAt || u.createdAt);
    if (u.id && loginDk) loginPairs.add(`${loginDk}|${u.id}`);
  }
  const loginDates = Array.from(loginPairs).map((p) => p.split('|')[0]);
  const logins = countByPeriods(
    loginDates,
    todayKey,
    yesterdayKey,
    last7Start,
    last30Start,
    customDateKey
  );

  // 4. Last 14 days daily breakdown (oldest -> newest for chart)
  const dayMap = new Map<string, DailyActivityRow>();
  const orderedKeys: string[] = [];
  for (let i = 13; i >= 0; i--) {
    const dk = getRelativeCambodiaDateKey(i);
    orderedKeys.push(dk);
    dayMap.set(dk, {
      date: dk,
      label: formatShortDateLabel(dk),
      visits: 0,
      mobileVisits: 0,
      desktopVisits: 0,
      registers: 0,
      logins: 0,
    });
  }

  for (const v of visitList) {
    const row = dayMap.get(v.date);
    if (row) {
      row.visits++;
      if (v.device === 'mobile') row.mobileVisits++;
      else row.desktopVisits++;
    }
  }
  for (const dk of registerDates) {
    const row = dayMap.get(dk);
    if (row) row.registers++;
  }
  for (const dk of loginDates) {
    const row = dayMap.get(dk);
    if (row) row.logins++;
  }

  const last14Days = orderedKeys.map((dk) => dayMap.get(dk)!);

  return {
    todayKey,
    yesterdayKey,
    customDateKey,
    visits,
    registers,
    logins,
    visitsTodayDevice,
    visitsYesterdayDevice,
    last14Days,
  };
}
