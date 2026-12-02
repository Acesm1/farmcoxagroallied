import {
  ADMIN_EMAIL,
  challengeTotp,
  clearSession,
  enrollTotp,
  getAdminSession,
  getVerifiedAdminSession,
  listFactors,
  signInWithPassword,
  signOut,
  verifyTotp,
} from './supabase-auth.js';

const root = document.getElementById('admin-root');
const gate = document.createElement('section');
gate.id = 'supabase-admin-gate';
gate.innerHTML = `
  <div class="auth-card">
    <p class="auth-kicker">FARMCOX ADMIN PORTAL</p>
    <h1 id="auth-title">Admin sign in</h1>
    <p id="auth-description">Sign in with the authorized administrator account and verify with your authenticator app.</p>
    <form id="auth-login">
      <label>Email address<input id="auth-email" type="email" autocomplete="username" required></label>
      <label>Password<input id="auth-password" type="password" autocomplete="current-password" required></label>
      <button class="auth-button" type="submit">Continue</button>
    </form>
    <div id="auth-enroll" hidden></div>
    <form id="auth-code" hidden>
      <label id="auth-code-label" for="auth-code-input">Authenticator code</label>
      <input id="auth-code-input" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,8}" maxlength="8" required>
      <button class="auth-button" type="submit">Verify and continue</button>
    </form>
    <p id="auth-error" class="auth-error" role="alert"></p>
    <a class="auth-back" href="/">Back to website</a>
  </div>`;
document.body.append(gate);

let pendingSession = null;
let factorId = '';
let challengeId = '';
let isEnrollment = false;
const byId = (id) => document.getElementById(id);
const setError = (message = '') => { byId('auth-error').textContent = message; };
const showCode = (enrollment = false) => {
  isEnrollment = enrollment;
  byId('auth-login').hidden = true;
  byId('auth-enroll').hidden = true;
  byId('auth-code').hidden = false;
  byId('auth-code-label').textContent = enrollment ? 'Enter the 6-digit code from your authenticator app' : 'Authenticator code';
  byId('auth-title').textContent = enrollment ? 'Verify authenticator' : 'Two-step verification';
  byId('auth-description').textContent = enrollment ? 'Scan the QR code or enter the setup key in your authenticator app, then enter its current code.' : 'Enter the current 6-digit code from your authenticator app.';
};

function setInputValue(input, value) {
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set;
  setter?.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new Event('change', { bubbles: true }));
}

async function finishGate(session) {
  const verified = await getVerifiedAdminSession(session);
  localStorage.setItem('farmcox-supabase-session', JSON.stringify(verified));
  gate.remove();
  root.style.visibility = 'visible';
  // The legacy dashboard shell still has a frontend-only sign-in form. The
  // server-verified Supabase+MFA gate above is authoritative; satisfy that
  // shell without asking the admin to sign in a second time.
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    const email = document.getElementById('admin-email');
    const password = document.getElementById('admin-password');
    if (email && password) {
      setInputValue(email, verified.user.email);
      setInputValue(password, 'supabase-mfa-verified');
      email.form?.requestSubmit();
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

async function startAuthenticatorSetup(session) {
  const { factor, challenge } = await enrollTotp(session.access_token);
  pendingSession = session;
  factorId = factor.id;
  challengeId = challenge.id;
  const qr = factor.totp?.qr_code;
  const secret = factor.totp?.secret;
  byId('auth-enroll').innerHTML = `${qr ? `<img class="auth-qr" alt="Authenticator setup QR code" src="${qr}">` : ''}<p>Scan the QR code with an authenticator app${secret ? ` or enter this setup key: <strong>${secret}</strong>` : ''}.</p>`;
  byId('auth-enroll').hidden = false;
  showCode(true);
  byId('auth-enroll').hidden = false;
}

async function handleLogin(event) {
  event.preventDefault();
  setError();
  const email = byId('auth-email').value.trim().toLowerCase();
  const password = byId('auth-password').value;
  try {
    if (!ADMIN_EMAIL) throw new Error('Admin email is not configured in Vercel. Add ADMIN_EMAIL and redeploy.');
    if (email !== ADMIN_EMAIL) throw new Error('This email is not the authorized FARMCOX administrator account.');
    const session = await signInWithPassword(email, password);
    const factors = await listFactors(session.access_token);
    const verifiedFactor = (factors.totp || factors.all || []).find((item) => item.factor_type === 'totp' && item.status === 'verified');
    if (!verifiedFactor) {
      await startAuthenticatorSetup(session);
      return;
    }
    pendingSession = session;
    factorId = verifiedFactor.id;
    const challenge = await challengeTotp(session.access_token, factorId);
    challengeId = challenge.id;
    showCode(false);
  } catch (error) {
    setError(error.message);
  }
}

async function handleCode(event) {
  event.preventDefault();
  setError();
  try {
    const session = await verifyTotp(pendingSession.access_token, factorId, challengeId, byId('auth-code-input').value);
    await finishGate(session);
  } catch (error) {
    setError(error.message);
  }
}

byId('auth-login').addEventListener('submit', handleLogin);
byId('auth-code').addEventListener('submit', handleCode);

// Sign out of Supabase when the dashboard's legacy sign-out controls are used.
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
