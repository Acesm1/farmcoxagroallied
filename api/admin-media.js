import { randomUUID } from 'node:crypto';

const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };
const BUCKET = 'farmcox-media';

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function verifyAdmin(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const url = process.env.SUPABASE_URL;
  const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (!token || !url || !publicKey || !adminEmail) return false;
  const response = await fetch(`${url.replace(/\/$/, '')}/auth/v1/user`, { headers: { apikey: publicKey, Authorization: `Bearer ${token}` } });
  if (!response.ok) return false;
  const user = await response.json();
  return user.email?.trim().toLowerCase() === adminEmail;
}

function adminStorageKey() {
  // These privileged credentials remain server-only and are never bundled to the browser.
  return process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }
  try {
    if (!(await verifyAdmin(req))) return sendJson(res, 401, { error: 'Only the configured admin can upload media.' });
    const { filename = 'image', contentType, base64 } = req.body || {};
    if (!ALLOWED_TYPES.has(contentType)) return sendJson(res, 400, { error: 'Choose a JPG, PNG, WebP or GIF image.' });
    if (typeof base64 !== 'string' || !base64 || base64.length > Math.ceil(MAX_IMAGE_BYTES * 4 / 3) + 8) return sendJson(res, 413, { error: 'Image must be smaller than 2 MB.' });
    const bytes = Buffer.from(base64, 'base64');
    if (!bytes.length || bytes.length > MAX_IMAGE_BYTES) return sendJson(res, 413, { error: 'Image must be smaller than 2 MB.' });
    const key = adminStorageKey();
    const url = process.env.SUPABASE_URL;
    if (!key || !url) return sendJson(res, 503, { error: 'Supabase Storage admin credentials are missing. Configure SUPABASE_SERVICE_ROLE_KEY on Vercel.' });

    const root = url.replace(/\/$/, '');
    const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
    const create = await fetch(`${root}/storage/v1/bucket`, {
      method: 'POST', headers,
      body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true, file_size_limit: MAX_IMAGE_BYTES, allowed_mime_types: [...ALLOWED_TYPES] }),
    });
    if (!create.ok && create.status !== 409) {
      const message = await create.text();
      throw new Error(`Could not prepare the media bucket (${create.status}): ${message.slice(0, 300)}`);
    }

    const objectName = `${randomUUID()}.${EXTENSIONS[contentType]}`;
    const objectPath = `uploads/${objectName}`;
    const uploaded = await fetch(`${root}/storage/v1/object/${BUCKET}/${objectPath}`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': contentType, 'x-upsert': 'true' },
      body: bytes,
    });
    if (!uploaded.ok) {
      const message = await uploaded.text();
      throw new Error(`Supabase Storage upload failed (${uploaded.status}): ${message.slice(0, 300)}`);
    }
    const safeTitle = String(filename).replace(/\\/g, '/').split('/').pop().replace(/\.[^.]+$/, '').slice(0, 120) || 'Image';
    return sendJson(res, 201, { url: `${root}/storage/v1/object/public/${BUCKET}/${objectPath}`, title: safeTitle, path: objectPath });
  } catch (error) {
    console.error('Admin media upload failed:', error);
    return sendJson(res, 503, { error: error.message || 'Could not upload the image.' });
  }
}
