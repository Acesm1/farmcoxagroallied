const STORE_KEY = 'farmcox:customer-enquiries';
const ENQUIRY_TYPES = new Set([
  'Product information',
  'Distribution opportunity',
  'Commercial partnership',
  'General enquiry',
]);

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function decodeClaims(token) {
  try {
    const payload = token.split('.')[1];
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return {};
  }
}

async function verifyAdminRequest(req) {
  const authorization = req.headers.authorization || '';
  const accessToken = authorization.replace(/^Bearer\s+/i, '').trim();
  const url = process.env.SUPABASE_URL;
  const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  const adminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  if (!accessToken || !url || !publicKey || !adminEmail) return false;

  // Ask Supabase Auth to validate the access token; never trust a decoded JWT alone.
  const response = await fetch(`${url.replace(/\/$/, '')}/auth/v1/user`, {
    headers: { apikey: publicKey, Authorization: `Bearer ${accessToken}` },
  });
  if (!response.ok) return false;
  const user = await response.json();
  const claims = decodeClaims(accessToken);
  return user.email?.toLowerCase() === adminEmail && claims.aal === 'aal2';
}

async function kvCommand(command) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('Inbox storage is not configured.');
  const response = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
  });
  const result = await response.json();
  if (!response.ok || result.error) throw new Error(result.error || 'Inbox storage request failed.');
  return result.result;
}

export default async function handler(req, res) {
  if (req.method === 'GET') {
    try {
      if (!(await verifyAdminRequest(req))) return sendJson(res, 401, { error: 'Sign in as the authorized admin and complete authenticator verification.' });
      const rows = await kvCommand(['LRANGE', STORE_KEY, '0', '99']);
      return sendJson(res, 200, { messages: (rows || []).map((row) => JSON.parse(row)) });
    } catch (error) {
      console.error('Could not load customer enquiries:', error);
      return sendJson(res, 503, { error: 'Could not load the inbox. Check Supabase Auth and Upstash configuration.' });
    }
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const type = typeof body.type === 'string' ? body.type.trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (name.length < 2 || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !ENQUIRY_TYPES.has(type) || message.length < 2 || message.length > 5000) {
    return sendJson(res, 400, { error: 'Please provide a valid name, email, enquiry type and message.' });
  }
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL || !process.env.ENQUIRY_TO_EMAIL) {
    return sendJson(res, 503, { error: 'Enquiry email is not configured yet. Please contact us by email or phone.' });
  }

  const enquiry = { id: `enquiry-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, name, email, type, message, date: new Date().toISOString(), read: false };
  try {
    await kvCommand(['LPUSH', STORE_KEY, JSON.stringify(enquiry)]);
    await kvCommand(['LTRIM', STORE_KEY, '0', '499']);
  } catch (error) {
    console.error('Could not save customer enquiry:', error);
    return sendJson(res, 503, { error: 'We could not save your enquiry just now. Please try again or email us directly.' });
  }

  try {
    const emailResponse = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL,
        to: [process.env.ENQUIRY_TO_EMAIL],
        reply_to: email,
        subject: `Website enquiry: ${type} — ${name}`,
        html: `<h2>New FARMCOX website enquiry</h2><p><strong>From:</strong> ${escapeHtml(name)} (${escapeHtml(email)})</p><p><strong>Enquiry type:</strong> ${escapeHtml(type)}</p><p><strong>Message:</strong></p><p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>`,
        text: `New FARMCOX website enquiry\n\nFrom: ${name} (${email})\nEnquiry type: ${type}\n\n${message}`,
      }),
    });
    if (!emailResponse.ok) {
      console.error('Resend rejected enquiry notification:', await emailResponse.text());
      return sendJson(res, 202, { ok: true, emailSent: false, message: 'Your enquiry was saved, but the email notification could not be sent. It is available in the customer inbox.' });
    }
  } catch (error) {
    console.error('Could not send enquiry notification:', error);
    return sendJson(res, 202, { ok: true, emailSent: false, message: 'Your enquiry was saved, but the email notification could not be sent. It is available in the customer inbox.' });
  }
  return sendJson(res, 201, { ok: true, emailSent: true });
}
