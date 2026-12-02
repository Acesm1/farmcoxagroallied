import { ADMIN_EMAIL, clearSession, establishAdminSession, getAdminSession, signInWithPassword, signOut } from './supabase-auth.js';

const root = document.getElementById('admin-root');
const gate = document.createElement('section');
gate.id = 'supabase-admin-gate';
gate.innerHTML = `
  <div class="auth-card">
    <p class="auth-kicker">FARMCOX ADMIN PORTAL</p>
    <h1>Admin sign in</h1>
    <p>Sign in with the authorized administrator email and password.</p>
    <form id="auth-login">
      <label for="auth-email">Email address</label><input id="auth-email" type="email" autocomplete="username" required>
      <label for="auth-password">Password</label><input id="auth-password" type="password" autocomplete="current-password" required>
      <button class="auth-button" type="submit">Sign in</button>
    </form>
    <p id="auth-error" class="auth-error" role="alert"></p>
    <a class="auth-back" href="/">Back to website</a>
  </div>`;
document.body.append(gate);

const byId = (id) => document.getElementById(id);
const setError = (message = '') => { byId('auth-error').textContent = message; };

function setInputValue(input, value) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

async function finishGate(session) {
  gate.remove();
  root.style.visibility = 'visible';
  // Reuse the existing dashboard shell after Supabase has verified the admin.
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    const email = document.getElementById('admin-email');
    const password = document.getElementById('admin-password');
    if (email && password) {
      setInputValue(email, session.user.email);
      setInputValue(password, 'supabase-authenticated');
      email.form?.requestSubmit();
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  setError('The admin dashboard did not finish loading. Refresh and try again.');
}

async function handleLogin(event) {
  event.preventDefault();
  setError();
  const email = byId('auth-email').value.trim().toLowerCase();
  const password = byId('auth-password').value;
  try {
    if (!ADMIN_EMAIL) throw new Error('ADMIN_EMAIL is missing from Vercel Production settings.');
    if (email !== ADMIN_EMAIL) throw new Error('Use the authorized admin email configured for this site.');
    const signedIn = await signInWithPassword(email, password);
    const session = await establishAdminSession(signedIn);
    await finishGate(session);
  } catch (error) {
    setError(error.message || 'Sign-in failed. Check the email and Supabase account password.');
  }
}

byId('auth-login').addEventListener('submit', handleLogin);

document.addEventListener('click', async (event) => {
  if (event.target.closest('.logout-button, .user-chip')) {
    event.preventDefault();
    event.stopImmediatePropagation();
    await signOut();
    location.reload();
  }
}, true);

(async () => {
  root.style.visibility = 'hidden';
  try {
    const session = await getAdminSession();
    if (session) {
      await finishGate(session);
      return;
    }
  } catch (error) {
    clearSession();
    setError(error.message);
  }
  byId('auth-email').value = ADMIN_EMAIL;
})();
