import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { verifyFirebaseIdToken } from './_verifyFirebaseToken.js';

interface VercelRequest extends IncomingMessage {
  body?: Record<string, unknown> | string;
}

interface VercelResponse extends ServerResponse {
  status: (code: number) => VercelResponse;
  json: (data: unknown) => void;
}

const VISITOR_FOLDERS = new Set([
  'tosderleng/reviews',
  'tosderleng/visitor-photos',
]);

const ADMIN_FOLDERS = new Set([
  'tosderleng/destinations',
  'tosderleng/activities',
  'tosderleng/sublocations',
  'tosderleng/services',
  'tosderleng/site',
  'tosderleng/reviews',
  'tosderleng/visitor-photos',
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

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required to upload images' });
    return;
  }

  let verified;
  try {
    verified = await verifyFirebaseIdToken(authHeader.slice('Bearer '.length).trim());
  } catch (err) {
    res.status(401).json({ error: err instanceof Error ? err.message : 'Invalid token' });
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

  const rawFolder = typeof body.folder === 'string' ? body.folder : 'tosderleng/visitor-photos';
  const allowedSet = verified.isAdmin ? ADMIN_FOLDERS : VISITOR_FOLDERS;
  if (!allowedSet.has(rawFolder)) {
    res.status(403).json({ error: 'Admin permission required to upload to this folder' });
    return;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const paramsToSign = `folder=${rawFolder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

  res.status(200).json({
    cloudName,
    apiKey,
    timestamp,
    folder: rawFolder,
    signature,
  });
}
