import crypto from 'node:crypto';

const FIREBASE_PROJECT_ID = 'online-fuze-s01dl';
const BOOTSTRAP_ADMIN_EMAIL = 'loymedia7@gmail.com';
const CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: Record<string, string> | null = null;
let certsExpiresAt = 0;

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  isAdmin: boolean;
  role: 'admin' | 'visitor';
}

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && now < certsExpiresAt) {
    return cachedCerts;
  }
  const res = await fetch(CERTS_URL);
  if (!res.ok) {
    throw new Error('Failed to fetch Firebase public signing certificates');
  }
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await res.json()) as Record<string, string>;
  certsExpiresAt = now + maxAgeSec * 1000;
  return cachedCerts;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return JSON.parse(Buffer.from(normalized + pad, 'base64').toString('utf8')) as T;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseToken> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token');
  }
  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Invalid Firebase ID token header');
  }

  const certs = await getGooglePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Unknown Firebase ID token signing key');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const sigNormalized = signatureB64.replace(/-/g, '+').replace(/_/g, '/');
  const sigPad = sigNormalized.length % 4 === 0 ? '' : '='.repeat(4 - (sigNormalized.length % 4));
  const sigBuf = Buffer.from(sigNormalized + sigPad, 'base64');

  if (!verifier.verify(cert, sigBuf)) {
    throw new Error('Invalid Firebase ID token signature');
  }

  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    admin?: boolean;
    role?: string;
  }>(payloadB64);

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Invalid Firebase ID token audience');
  }
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Invalid Firebase ID token issuer');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Invalid Firebase ID token subject');
  }
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Expired Firebase ID token');
  }
  if (payload.iat && payload.iat > nowSec + 300) {
    throw new Error('Token issued in the future');
  }

  const email = (payload.email || '').toLowerCase();
  const emailVerified = payload.email_verified === true;
  const isBootstrapAdmin = emailVerified && email === BOOTSTRAP_ADMIN_EMAIL;
  const hasAdminClaim = payload.admin === true || payload.role === 'admin';
  const isAdmin = isBootstrapAdmin || hasAdminClaim;

  return {
    uid: payload.sub,
    email,
    emailVerified,
    isAdmin,
    role: isAdmin ? 'admin' : 'visitor',
  };
}
