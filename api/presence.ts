import type { IncomingMessage, ServerResponse } from 'node:http';

interface VercelRequest extends IncomingMessage {
  body?: Record<string, unknown> | string;
}

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => void;
}

interface SessionEntry {
  path: string;
  device: 'mobile' | 'desktop';
  lastSeen: number;
}

const TTL_MS = 60_000;
const globalStore = globalThis as unknown as {
  __tdlPresence?: Map<string, SessionEntry>;
};
const activeSessions: Map<string, SessionEntry> =
  globalStore.__tdlPresence || (globalStore.__tdlPresence = new Map());

function pruneExpired(now: number) {
  for (const [sid, entry] of activeSessions.entries()) {
    if (now - entry.lastSeen > TTL_MS) {
      activeSessions.delete(sid);
    }
  }
}

function summarize(now: number) {
  pruneExpired(now);
  const pageMap = new Map<string, number>();
  let mobile = 0;
  let desktop = 0;

  for (const entry of activeSessions.values()) {
    pageMap.set(entry.path, (pageMap.get(entry.path) || 0) + 1);
    if (entry.device === 'mobile') mobile++;
    else desktop++;
  }

  const pages = Array.from(pageMap.entries())
    .map(([path, count]) => ({ path, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);

  return {
    activeCount: activeSessions.size,
    mobile,
    desktop,
    pages,
    updatedAt: new Date(now).toISOString(),
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const now = Date.now();
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'GET') {
    res.status(200).json(summarize(now));
    return;
  }

  if (req.method === 'POST') {
    let body: Record<string, unknown> = {};
    if (typeof req.body === 'string') {
      try {
        body = JSON.parse(req.body);
      } catch {
        body = {};
      }
    } else if (req.body && typeof req.body === 'object') {
      body = req.body;
    }

    const url = new URL(req.url || '/api/presence', 'http://localhost');
    const leave = url.searchParams.get('leave') === '1' || body.leave === true;
    const rawSid =
      (typeof body.sessionId === 'string' && body.sessionId) ||
      url.searchParams.get('sid') ||
      '';
    const sid = rawSid.slice(0, 64).trim();

    if (sid) {
      if (leave) {
        activeSessions.delete(sid);
      } else {
        const rawPath = typeof body.path === 'string' ? body.path : '/';
        const cleanPath = rawPath.startsWith('/') ? rawPath.slice(0, 120) : '/';
        const device = body.device === 'mobile' ? 'mobile' : 'desktop';
        activeSessions.set(sid, { path: cleanPath, device, lastSeen: now });
      }
    }

    res.status(200).json(summarize(now));
    return;
  }

  res.status(405).json({ error: 'Method not allowed' });
}
