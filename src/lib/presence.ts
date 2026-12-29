import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { recordDailyVisit } from '../services/firestoreService';

export interface LivePresenceSnapshot {
  activeCount: number;
  mobile: number;
  desktop: number;
  pages: { path: string; count: number }[];
  updatedAt: string;
}

const SESSION_KEY = 'tdl_visitor_sid';

function getSessionId(): string {
  if (typeof window === 'undefined') return '';
  let sid = window.sessionStorage.getItem(SESSION_KEY);
  if (!sid) {
    sid = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(SESSION_KEY, sid);
  }
  return sid;
}

function getDeviceType(): 'mobile' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  return window.innerWidth < 768 ? 'mobile' : 'desktop';
}

export function useVisitorPresence() {
  const location = useLocation();

  useEffect(() => {
    const sid = getSessionId();
    if (!sid) return;
    const device = getDeviceType();

    // Persist 1 unique public visit per session per Cambodia calendar day
    if (!location.pathname.startsWith('/admin')) {
      recordDailyVisit(sid, location.pathname, device).catch(() => {});
    }

    const sendHeartbeat = () => {
      fetch('/api/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sid,
          path: location.pathname,
          device,
        }),
        keepalive: true,
      }).catch(() => {});
    };

    sendHeartbeat();
    const timer = window.setInterval(sendHeartbeat, 20_000);

    const onBeforeUnload = () => {
      if (navigator.sendBeacon) {
        navigator.sendBeacon(`/api/presence?leave=1&sid=${encodeURIComponent(sid)}`);
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [location.pathname]);
}

export async function fetchLivePresence(): Promise<LivePresenceSnapshot> {
  try {
    const res = await fetch('/api/presence', { cache: 'no-store' });
    if (!res.ok) throw new Error('Presence unavailable');
    return (await res.json()) as LivePresenceSnapshot;
  } catch {
    return {
      activeCount: 1,
      mobile: getDeviceType() === 'mobile' ? 1 : 0,
      desktop: getDeviceType() === 'desktop' ? 1 : 0,
      pages: [{ path: window.location.pathname, count: 1 }],
      updatedAt: new Date().toISOString(),
    };
  }
}
