import { clearSession, getAdminSession, loadEnquiries, signOut } from './supabase-auth.js';

const byId = (id) => document.getElementById(id);
const auth = byId('inbox-auth');
const app = byId('inbox-app');
let session = null;
let messages = [];
let selectedId = '';

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function showAuth(message = '') {
  auth.hidden = false;
  app.hidden = true;
  byId('auth-message').textContent = message;
}

function showApp() {
  auth.hidden = true;
  app.hidden = false;
}

function renderDetail() {
  const message = messages.find((item) => item.id === selectedId);
  byId('detail').innerHTML = message
    ? `<h2>${escapeHtml(message.name)}</h2><div class="meta"><div><strong>Email:</strong> <a href="mailto:${escapeHtml(message.email)}">${escapeHtml(message.email)}</a></div><div><strong>Type:</strong> ${escapeHtml(message.type)}</div><div><strong>Received:</strong> ${new Date(message.date).toLocaleString()}</div></div><hr><p class="message">${escapeHtml(message.message)}</p>`
    : '<div class="empty">Choose an enquiry to read its message.</div>';
}

function render() {
  const query = byId('search').value.trim().toLowerCase();
  const found = messages.filter((message) => `${message.name} ${message.email} ${message.type} ${message.message}`.toLowerCase().includes(query));
  byId('list').innerHTML = found.length
    ? found.map((message) => `<button class="item${selectedId === message.id ? ' selected' : ''}" data-id="${escapeHtml(message.id)}"><strong>${escapeHtml(message.name)}</strong><span>${escapeHtml(message.type)} · ${new Date(message.date).toLocaleString()}</span><span>${escapeHtml(message.email)}</span><span>${escapeHtml(message.message.slice(0, 110))}${message.message.length > 110 ? '…' : ''}</span></button>`).join('')
    : '<div class="empty">No customer enquiries yet.</div>';
  byId('list').querySelectorAll('[data-id]').forEach((button) => button.addEventListener('click', () => {
    selectedId = button.dataset.id;
    render();
    renderDetail();
  }));
  renderDetail();
}

async function refreshInbox() {
  byId('status').textContent = 'Loading enquiries…';
  try {
    session = await getAdminSession();
    if (!session) {
      clearSession();
      showAuth('Please sign in as the authorized administrator and complete authenticator verification.');
      return;
    }
    messages = await loadEnquiries(session);
    if (!messages.some((message) => message.id === selectedId)) selectedId = messages[0]?.id || '';
    byId('status').textContent = `${messages.length} ${messages.length === 1 ? 'enquiry' : 'enquiries'} · latest 100`;
    render();
  } catch (error) {
    byId('status').textContent = error.message;
    if (/unauthorized|authenticator|sign in/i.test(error.message)) showAuth(error.message);
  }
}

byId('refresh').addEventListener('click', refreshInbox);
byId('search').addEventListener('input', render);
byId('logout').addEventListener('click', async () => {
  await signOut();
  session = null;
  showAuth('You have signed out.');
});
byId('admin-login').addEventListener('click', () => { location.href = '/admin.html'; });

(async () => {
  showAuth('Checking administrator sign-in…');
  session = await getAdminSession();
  if (!session) {
    showAuth('Sign in from the admin dashboard and complete authenticator verification.');
    return;
  }
  showApp();
  await refreshInbox();
})();
