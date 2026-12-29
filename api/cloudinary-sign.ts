import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

interface VercelRequest extends IncomingMessage {
  body?: Record<string, unknown> | string;
}

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => void;
}

const ALLOWED_FOLDERS = new Set([
  'tosderleng/destinations',
  'tosderleng/activities',
  'tosderleng/sublocations',
  'tosderleng/services',
  'tosderleng/reviews',
  'tosderleng/visitor-photos',
  'tosderleng/site',
]);

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    res.status(503).json({ error: 'Cloudinary signing is not configured on the server' });
    return;
  }

  // Require a Firebase ID token header from signed-in users
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ') || authHeader.length < 40) {
    res.status(401).json({ error: 'Authentication required to upload images' });
    return;
  }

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

  const rawFolder = typeof body.folder === 'string' ? body.folder : 'tosderleng/destinations';
  const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : 'tosderleng/destinations';
  const timestamp = Math.floor(Date.now() / 1000);

  const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

  res.status(200).json({
    cloudName,
    apiKey,
    timestamp,
    folder,
    signature,
  });
}
