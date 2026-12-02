const STORAGE_KEY = 'farmcox-portal-session';

function configuration() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Supabase URL and publishable key are required for customer and staff accounts.');
  return { url: url.replace(/\/$/, ''), key };
}

function readSession() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); }
  catch { return null; }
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
  const { url, key } = configuration();
  const response = await fetch(`${url}/auth/v1${path}`, {
    method,
    headers: {
      apikey: key,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result.msg || result.message || result.error_description || result.error || `Account request failed (${response.status}).`);
  }
  return result;
}

async function withUser(session) {
  const user = await request('/user', { token: session.access_token });
  return storeSession({ ...session, user });
}

export async function getPortalSession() {
  configuration();
  let session = readSession();
  if (!session?.access_token && location.hash) {
    const params = new URLSearchParams(location.hash.slice(1));
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    if (accessToken && refreshToken) {
      session = storeSession({
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_in: Number(params.get('expires_in')) || 3600,
      });
      history.replaceState(null, '', `${location.pathname}${location.search}`);
    }
  }
  if (!session?.access_token || !session?.refresh_token) return null;
  if (session.expires_at < Math.floor(Date.now() / 1000) + 60) {
    try {
      session = storeSession(await request('/token?grant_type=refresh_token', {
        method: 'POST',
        body: { refresh_token: session.refresh_token },
      }));
    } catch (error) {
      localStorage.removeItem(STORAGE_KEY);
      throw new Error(`Your account session expired. Sign in again. ${error.message}`);
    }
  }
  return withUser(session);
}

export async function signInPortal(email, password) {
  const session = await request('/token?grant_type=password', {
    method: 'POST',
    body: { email, password },
  });
  return withUser(storeSession(session));
}

export async function signUpPortal(email, password, name, redirectTo) {
  const result = await request(`/signup?redirect_to=${encodeURIComponent(redirectTo)}`, {
    method: 'POST',
    body: { email, password, data: { full_name: name } },
  });
  if (!result.access_token) return null;
  return withUser(storeSession(result));
}

export async function signOutPortal() {
  const session = readSession();
  let requestError = null;
  if (session?.access_token) {
    try { await request('/logout', { method: 'POST', token: session.access_token }); }
    catch (error) { requestError = error; }
  }
  localStorage.removeItem(STORAGE_KEY);
  if (requestError) throw requestError;
}
