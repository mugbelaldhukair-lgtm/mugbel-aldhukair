import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const BOOTSTRAP_ADMIN_EMAIL = 'mugbelaldhukair@gmail.com';
const MAX_BODY_BYTES = 64 * 1024;

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const candidates = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(process.cwd(), '..', '..', 'firebase-applet-config.json'),
  ];

  for (const configPath of candidates) {
    if (fs.existsSync(configPath)) {
      const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig;
      if (raw.projectId && raw.projectId !== 'remixed-project-id') {
        return raw;
      }
    }
  }

  const envProjectId = (process.env.FIREBASE_PROJECT_ID || '').trim();
  const envDbId = (process.env.FIREBASE_DATABASE_ID || '').trim();
  if (envProjectId) {
    return {
      projectId: envProjectId,
      firestoreDatabaseId: envDbId || undefined,
    };
  }

  throw new Error('Firebase project configuration not found.');
}

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function verifyCallerIsAdmin(
  authHeader: string | null,
  firebaseConfig: FirebaseAppletConfig
): Promise<{ uid: string; email: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('UNAUTHORIZED: Missing Bearer token.');
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    throw new Error('UNAUTHORIZED: Empty Bearer token.');
  }

  const adminApp = getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseConfig.projectId });
  const adminAuth = getAuth(adminApp);

  const decoded = await adminAuth.verifyIdToken(idToken);
  if (!decoded.email_verified) {
    throw new Error('FORBIDDEN: Email verification is required.');
  }

  if (decoded.email === BOOTSTRAP_ADMIN_EMAIL) {
    return { uid: decoded.uid, email: decoded.email };
  }

  const dbId = encodeURIComponent(firebaseConfig.firestoreDatabaseId || '(default)');
  const projectId = encodeURIComponent(firebaseConfig.projectId);
  const uid = encodeURIComponent(decoded.uid);
  const checkUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${dbId}/documents/admins/${uid}`;

  const resp = await fetch(checkUrl, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (!resp.ok) {
    throw new Error('FORBIDDEN: Administrator privileges required.');
  }

  return { uid: decoded.uid, email: decoded.email || '' };
}

function extractCloudinaryTarget(rawUrl: string): { cloudName: string; publicId: string } | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' || parsed.hostname !== 'res.cloudinary.com') {
    return null;
  }

  const pathParts = parsed.pathname.split('/').filter(Boolean);
  const uploadIdx = pathParts.findIndex((seg, i) => seg === 'upload' && pathParts[i - 1] === 'image');
  if (uploadIdx < 2) {
    return null;
  }

  const cloudName = pathParts[uploadIdx - 2];
  if (!/^[a-zA-Z0-9_-]+$/.test(cloudName)) {
    return null;
  }

  let remainder = pathParts.slice(uploadIdx + 1);
  if (remainder.length === 0) return null;

  const versionIdx = remainder.findIndex((seg) => /^v\d+$/.test(seg));
  if (versionIdx !== -1) {
    remainder = remainder.slice(versionIdx + 1);
  } else {
    while (remainder.length > 1 && (remainder[0].includes(',') || /^[a-z]{1,3}_[^/]+$/.test(remainder[0]))) {
      remainder = remainder.slice(1);
    }
  }

  if (remainder.length === 0) return null;
  const joined = remainder.join('/');
  const publicId = decodeURIComponent(joined.replace(/\.[^/.]+$/, ''));
  if (!publicId || publicId.length > 300) {
    return null;
  }

  return { cloudName, publicId };
}

async function destroyCloudinaryAsset(
  cloudName: string,
  publicId: string,
  apiKey: string,
  apiSecret: string
): Promise<{ ok: boolean; result?: string; error?: string }> {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const stringToSign = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash('sha1').update(stringToSign).digest('hex');

  const body = new URLSearchParams({
    public_id: publicId,
    timestamp,
    api_key: apiKey,
    signature,
  });

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    }
  );

  const data = (await response.json().catch(() => ({}))) as {
    result?: string;
    error?: { message?: string };
  };

  if (!response.ok || (data.result !== 'ok' && data.result !== 'not found')) {
    return {
      ok: false,
      error: data.error?.message || `Cloudinary destroy returned ${response.status} (${data.result || 'unknown'})`,
    };
  }

  return { ok: true, result: data.result };
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') {
    return jsonResponse(405, { error: 'Method not allowed.' });
  }

  let firebaseConfig: FirebaseAppletConfig;
  try {
    firebaseConfig = loadFirebaseConfig();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Server configuration error.';
    return jsonResponse(500, { error: msg });
  }

  try {
    await verifyCallerIsAdmin(req.headers.get('authorization'), firebaseConfig);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unauthorized';
    const status = msg.startsWith('FORBIDDEN') ? 403 : 401;
    return jsonResponse(status, { error: msg });
  }

  let bodyText = '';
  try {
    bodyText = await req.text();
  } catch {
    return jsonResponse(400, { error: 'Invalid request body.' });
  }

  if (Buffer.byteLength(bodyText, 'utf8') > MAX_BODY_BYTES) {
    return jsonResponse(413, { error: 'Request payload too large.' });
  }

  let body: { imageUrls?: unknown };
  try {
    body = JSON.parse(bodyText) as { imageUrls?: unknown };
  } catch {
    return jsonResponse(400, { error: 'Malformed JSON body.' });
  }

  if (!Array.isArray(body?.imageUrls)) {
    return jsonResponse(400, { error: 'imageUrls array is required.' });
  }

  const urls = body.imageUrls
    .filter((u): u is string => typeof u === 'string' && u.length <= 500)
    .slice(0, 20);

  const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
  const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
  const envCloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();

  if (!apiKey || !apiSecret) {
    return jsonResponse(200, {
      configured: false,
      deleted: [],
      failed: [],
      skipped: urls,
      message: 'CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET are not configured on the server.',
    });
  }

  const deleted: string[] = [];
  const failed: { url: string; reason: string }[] = [];
  const skipped: string[] = [];

  for (const url of urls) {
    const target = extractCloudinaryTarget(url);
    if (!target) {
      skipped.push(url);
      continue;
    }
    if (envCloudName && target.cloudName !== envCloudName) {
      failed.push({ url, reason: 'Cloud name does not match configured server CLOUDINARY_CLOUD_NAME.' });
      continue;
    }

    const result = await destroyCloudinaryAsset(
      target.cloudName,
      target.publicId,
      apiKey,
      apiSecret
    );
    if (result.ok) {
      deleted.push(url);
    } else {
      failed.push({ url, reason: result.error || 'Failed to delete Cloudinary asset.' });
    }
  }

  return jsonResponse(200, {
    configured: true,
    deleted,
    failed,
    skipped,
  });
}
