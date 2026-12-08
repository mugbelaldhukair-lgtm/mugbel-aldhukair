import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BOOTSTRAP_ADMIN_EMAIL = 'mugbelaldhukair@gmail.com';
const PORT = Number(process.env.PORT) || 3000;

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (!fs.existsSync(configPath)) {
    throw new Error('firebase-applet-config.json not found.');
  }
  const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseAppletConfig;
  if (!raw.projectId || raw.projectId === 'remixed-project-id') {
    throw new Error('Firebase project is not provisioned yet.');
  }
  return raw;
}

const firebaseConfig = loadFirebaseConfig();
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

async function verifyCallerIsAdmin(authHeader: string | undefined): Promise<{ uid: string; email: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new Error('UNAUTHORIZED: Missing Bearer token.');
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    throw new Error('UNAUTHORIZED: Empty Bearer token.');
  }

  const decoded = await adminAuth.verifyIdToken(idToken);
  if (!decoded.email_verified) {
    throw new Error('FORBIDDEN: Email verification is required.');
  }

  if (decoded.email === BOOTSTRAP_ADMIN_EMAIL) {
    return { uid: decoded.uid, email: decoded.email };
  }

  // Verify admin membership via Firestore REST API using caller's own Firebase ID token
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
  // Expected shape: /<cloudName>/image/upload/[transforms]/[v1234]/<public_id>.<ext>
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
    // Strip leading transformation segments (e.g. "f_auto,q_auto" or "w_640,c_limit")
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/cloudinary/destroy', async (req, res) => {
    try {
      await verifyCallerIsAdmin(req.headers.authorization);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unauthorized';
      const status = msg.startsWith('FORBIDDEN') ? 403 : 401;
      res.status(status).json({ error: msg });
      return;
    }

    const body = req.body as { imageUrls?: unknown };
    if (!Array.isArray(body?.imageUrls)) {
      res.status(400).json({ error: 'imageUrls array is required.' });
      return;
    }

    const urls = body.imageUrls
      .filter((u): u is string => typeof u === 'string' && u.length <= 500)
      .slice(0, 20);

    const apiKey = (process.env.CLOUDINARY_API_KEY || '').trim();
    const apiSecret = (process.env.CLOUDINARY_API_SECRET || '').trim();
    const envCloudName = (process.env.CLOUDINARY_CLOUD_NAME || '').trim();

    if (!apiKey || !apiSecret) {
      res.json({
        configured: false,
        deleted: [],
        failed: [],
        skipped: urls,
        message: 'CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET are not configured on the server.',
      });
      return;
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

    res.json({
      configured: true,
      deleted,
      failed,
      skipped,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
