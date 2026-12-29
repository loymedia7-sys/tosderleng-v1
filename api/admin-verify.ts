import type { IncomingMessage, ServerResponse } from 'node:http';
import { verifyFirebaseIdToken } from './_verifyFirebaseToken.js';

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => void;
}

export default async function handler(req: IncomingMessage, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token' });
    return;
  }

  try {
    const token = authHeader.slice('Bearer '.length).trim();
    const verified = await verifyFirebaseIdToken(token);
    res.status(200).json({
      uid: verified.uid,
      email: verified.email,
      emailVerified: verified.emailVerified,
      role: verified.role,
      isAdmin: verified.isAdmin,
    });
  } catch (err) {
    res.status(401).json({
      error: err instanceof Error ? err.message : 'Unauthorized',
    });
  }
}
