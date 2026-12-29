import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function localPresencePlugin(): Plugin {
  const TTL_MS = 60_000;
  const sessions = new Map<string, { path: string; device: 'mobile' | 'desktop'; lastSeen: number }>();

  const summarize = (now: number) => {
    for (const [sid, entry] of sessions.entries()) {
      if (now - entry.lastSeen > TTL_MS) sessions.delete(sid);
    }
    const pageCounts = new Map<string, number>();
    let mobile = 0;
    let desktop = 0;
    for (const entry of sessions.values()) {
      pageCounts.set(entry.path, (pageCounts.get(entry.path) || 0) + 1);
      if (entry.device === 'mobile') mobile++;
      else desktop++;
    }
    return {
      activeCount: sessions.size,
      mobile,
      desktop,
      pages: Array.from(pageCounts.entries())
        .map(([path, count]) => ({ path, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
      updatedAt: new Date(now).toISOString(),
    };
  };

  return {
    name: 'local-presence-api',
    configureServer(server) {
      server.middlewares.use('/api/presence', (req, res, next) => {
        const now = Date.now();
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');

        if (req.method === 'GET') {
          res.end(JSON.stringify(summarize(now)));
          return;
        }
        if (req.method === 'POST') {
          let raw = '';
          req.on('data', (chunk) => {
            raw += chunk;
          });
          req.on('end', () => {
            let body: Record<string, unknown> = {};
            try {
              body = raw ? JSON.parse(raw) : {};
            } catch {
              body = {};
            }
            const url = new URL(req.url || '/', 'http://localhost');
            const leave = url.searchParams.get('leave') === '1' || body.leave === true;
            const sid = String(body.sessionId || url.searchParams.get('sid') || '').slice(0, 64).trim();
            if (sid) {
              if (leave) {
                sessions.delete(sid);
              } else {
                const p = typeof body.path === 'string' && body.path.startsWith('/') ? body.path.slice(0, 120) : '/';
                const device = body.device === 'mobile' ? 'mobile' : 'desktop';
                sessions.set(sid, { path: p, device, lastSeen: now });
              }
            }
            res.end(JSON.stringify(summarize(now)));
          });
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localPresencePlugin()],
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          leaflet: ['leaflet', 'leaflet.markercluster'],
          router: ['react-router-dom'],
        },
      },
    },
  },
  server: {
    port: 5173,
    host: '0.0.0.0',
  },
});
