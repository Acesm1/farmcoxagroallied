function configuration() {
  const apiKey = process.env.MONNIFY_API_KEY;
  const secretKey = process.env.MONNIFY_SECRET_KEY;
  const contractCode = process.env.MONNIFY_CONTRACT_CODE;
  if (!apiKey || !secretKey || !contractCode) {
    throw new Error('Monnify is not configured. Add its API key, secret key, and contract code to Vercel Environment Variables.');
  }

  const baseUrl = process.env.MONNIFY_BASE_URL || 'https://api.monnify.com';
  const allowedHosts = new Set(['api.monnify.com', 'sandbox.monnify.com']);
  const parsed = new URL(baseUrl);
  if (parsed.protocol !== 'https:' || !allowedHosts.has(parsed.host)) {
    throw new Error('MONNIFY_BASE_URL must be the Monnify production or sandbox HTTPS endpoint.');
  }

  return { apiKey, secretKey, contractCode, baseUrl: parsed.origin };
}

export function validateMonnifyConfiguration() {
  configuration();
}

async function parseResponse(response, operation) {
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.requestSuccessful) {
    const message = result?.responseMessage || `${operation} failed (${response.status}).`;
    throw new Error(message);
  }
  return result.responseBody;
}

async function getAccessToken(config) {
  const credentials = Buffer.from(`${config.apiKey}:${config.secretKey}`).toString('base64');
  const response = await fetch(`${config.baseUrl}/api/v1/auth/login`, {
    method: 'POST',
    headers: { Authorization: `Basic ${credentials}` },
  });
  const body = await parseResponse(response, 'Monnify authentication');
  if (!body?.accessToken) throw new Error('Monnify did not return an access token.');
  return body.accessToken;
}

export async function initializeMonnifyTransaction({ amountNgn, customerName, customerEmail, paymentReference, redirectUrl }) {
  const config = configuration();
  const token = await getAccessToken(config);
  const response = await fetch(`${config.baseUrl}/api/v1/merchant/transactions/init-transaction`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: amountNgn,
      customerName,
      customerEmail,
      paymentReference,
      paymentDescription: `FARMCOX online order ${paymentReference}`,
      currencyCode: 'NGN',
      contractCode: config.contractCode,
      redirectUrl,
    }),
  });
  const body = await parseResponse(response, 'Monnify checkout initialization');
  if (body?.paymentReference !== paymentReference) {
    throw new Error('Monnify returned a payment reference that did not match the order.');
  }
  let checkout;
  try {
    checkout = new URL(body?.checkoutUrl);
  } catch {
    throw new Error('Monnify did not return a valid checkout URL.');
  }
  if (checkout.protocol !== 'https:' || !checkout.hostname.endsWith('.monnify.com')) {
    throw new Error('Monnify returned an unexpected checkout address.');
  }
  if (!body?.transactionReference) throw new Error('Monnify did not return a transaction reference.');
  return { checkoutUrl: checkout.href, transactionReference: String(body.transactionReference) };
}

export async function verifyMonnifyTransaction(transactionReference) {
  if (!transactionReference) throw new Error('The order does not have a Monnify transaction reference.');
  const config = configuration();
  const token = await getAccessToken(config);
  const response = await fetch(
    `${config.baseUrl}/api/v2/transactions/${encodeURIComponent(transactionReference)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  return parseResponse(response, 'Monnify payment verification');
}
