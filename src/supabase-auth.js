const STORAGE_KEY = 'farmcox-supabase-session';
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL || '').trim().toLowerCase();

function config() {
  if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error('Supabase URL or publishable key is missing from the Vercel Production build environment.');
  if (!ADMIN_EMAIL) throw new Error('ADMIN_EMAIL is missing from the Vercel Production environment.');
}

function readSession() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); } catch { return null; }
}

export function clearSession() {
  localStorage.removeItem(STORAGE_KEY);
  localStorage.removeItem('farmcox-inbox-token');
}

function storeSession(value) {
  const session = {
    ...value,
    expires_at: value.expires_at || Math.floor(Date.now() / 1000) + (value.expires_in || 3600),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  return session;
}

async function request(path, { method = 'GET', token, body } = {}) {
  config();
  const response = await fetch(`${SUPABASE_URL}/auth/v1${path}`, {
    method,
    headers: {
      apikey: SUPABASE_KEY,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.msg || result.message || result.error_description || result.error || `Supabase sign-in failed (${response.status}).`);
  return result;
}

export async function signInWithPassword(email, password) {
  return request('/token?grant_type=password', { method: 'POST', body: { email, password } });
}

export async function signOut() {
  const session = readSession();
  if (session?.access_token) {
    try { await request('/logout', { method: 'POST', token: session.access_token }); } catch { /* Always complete local sign-out. */ }
  }
  clearSession();
}

async function fetchAdminUser(token) {
  const user = await request('/user', { token });
  if (user.email?.trim().toLowerCase() !== ADMIN_EMAIL) {
    throw new Error('This Supabase account is not the authorized FARMCOX administrator.');
  }
  return user;
}

export async function establishAdminSession(session) {
  config();
  const user = await fetchAdminUser(session.access_token);
  return storeSession({ ...session, user });
}

export async function getAdminSession() {
  config();
  let session = readSession();
  if (!session?.access_token || !session?.refresh_token) return null;
  if (session.expires_at < Math.floor(Date.now() / 1000) + 60) {
    try {
      session = storeSession(await request('/token?grant_type=refresh_token', {
        method: 'POST', body: { refresh_token: session.refresh_token },
      }));
    } catch { clearSession(); return null; }
  }
  try {
    const user = await fetchAdminUser(session.access_token);
    return storeSession({ ...session, user });
  } catch {
    clearSession();
    return null;
  }
}

export async function loadEnquiries(session) {
  const response = await fetch('/api/enquiries', {
    headers: { Authorization: `Bearer ${session.access_token}` },
    cache: 'no-store',
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Could not load customer enquiries.');
  return result.messages || [];
}
