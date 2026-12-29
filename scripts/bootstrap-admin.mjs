#!/usr/bin/env node
/**
 * Trusted server-side Firebase Admin bootstrap script for តោះដើរលេង (TosDerLeng).
 *
 * Grants the `admin` role securely via:
 *   1. Firebase Authentication custom user claims: { admin: true, role: 'admin' }
 *   2. Cloud Firestore `users/{uid}` document in database `tosderleng-db`: { role: 'admin' }
 *
 * Usage (requires GOOGLE_APPLICATION_CREDENTIALS or gcloud Application Default Credentials):
 *   node scripts/bootstrap-admin.mjs loymedia7@gmail.com
 */

import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const targetEmail = (process.argv[2] || 'loymedia7@gmail.com').trim().toLowerCase();
const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const PROJECT_ID = config.projectId;
const DATABASE_ID = config.firestoreDatabaseId || 'tosderleng-db';

function getAccessToken() {
  return execSync('gcloud auth print-access-token --quiet', { encoding: 'utf8' }).trim();
}

async function run() {
  const token = getAccessToken();
  const headers = {
    Authorization: `Bearer ${token}`,
    'X-Goog-User-Project': PROJECT_ID,
    'Content-Type': 'application/json',
  };

  // 1. Find Firebase Authentication UID by email
  const lookupRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:lookup`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({ email: [targetEmail] }),
    }
  );
  if (!lookupRes.ok) {
    throw new Error(`Auth lookup failed: ${lookupRes.status} ${await lookupRes.text()}`);
  }
  const lookupData = await lookupRes.json();
  const user = lookupData.users?.[0];
  if (!user?.localId) {
    throw new Error(
      `No Firebase Auth user found for ${targetEmail}. Have the user sign in with Google once first.`
    );
  }

  const uid = user.localId;
  console.log(`Found Firebase Auth UID: ${uid} (${user.email})`);

  // 2. Grant trusted Firebase Auth custom claim { admin: true, role: 'admin' }
  const claimRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:update`,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        localId: uid,
        customAttributes: JSON.stringify({ admin: true, role: 'admin' }),
      }),
    }
  );
  if (!claimRes.ok) {
    throw new Error(`Custom claim update failed: ${claimRes.status} ${await claimRes.text()}`);
  }
  console.log(`Granted Firebase Auth custom claims { admin: true, role: 'admin' } to ${uid}`);

  // 3. Create or update users/{uid} in Firestore with role: 'admin'
  const docUrl = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/users/${uid}?updateMask.fieldPaths=id&updateMask.fieldPaths=email&updateMask.fieldPaths=displayName&updateMask.fieldPaths=photoURL&updateMask.fieldPaths=preferredLanguage&updateMask.fieldPaths=role&updateMask.fieldPaths=createdAt`;
  const patchRes = await fetch(docUrl, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({
      fields: {
        id: { stringValue: uid },
        email: { stringValue: user.email || targetEmail },
        displayName: { stringValue: user.displayName || 'Administrator' },
        photoURL: { stringValue: user.photoUrl || '' },
        preferredLanguage: { stringValue: 'km' },
        role: { stringValue: 'admin' },
        createdAt: { stringValue: new Date().toISOString() },
      },
    }),
  });
  if (!patchRes.ok) {
    throw new Error(`Firestore users/${uid} update failed: ${patchRes.status} ${await patchRes.text()}`);
  }
  console.log(`Updated Firestore ${DATABASE_ID}/users/${uid} -> role: "admin"`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
