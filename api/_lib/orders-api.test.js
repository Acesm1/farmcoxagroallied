import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_DATA } from './workspace.js';
import ordersHandler from '../orders.js';

function responseFor(status, result) {
  return new Response(JSON.stringify(result), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

async function invoke(method, body, token = 'customer-token') {
  const response = {
    statusCode: 0,
    headers: {},
    body: '',
    setHeader(name, value) { this.headers[name] = value; },
    end(value) { this.body = value; },
  };
  await ordersHandler({ method, headers: { authorization: `Bearer ${token}` }, body }, response);
  return { status: response.statusCode, body: JSON.parse(response.body) };
}

test('checkout uses trusted catalog prices and customer order access stays scoped', async () => {
  const env = {
    SUPABASE_URL: process.env.SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: process.env.SUPABASE_PUBLISHABLE_KEY,
    UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
    UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
    MONNIFY_API_KEY: process.env.MONNIFY_API_KEY,
    MONNIFY_SECRET_KEY: process.env.MONNIFY_SECRET_KEY,
    MONNIFY_CONTRACT_CODE: process.env.MONNIFY_CONTRACT_CODE,
    MONNIFY_BASE_URL: process.env.MONNIFY_BASE_URL,
    PUBLIC_SITE_URL: process.env.PUBLIC_SITE_URL,
  };
  const originalFetch = globalThis.fetch;
  const workspace = structuredClone(DEFAULT_DATA);
  workspace.products[0].priceNgn = 1000;
  workspace.products[0].stock = 5;
  workspace.settings.flatShippingNgn = 50;
  workspace.orders.push({
    reference: 'OTHER-ORDER',
    customerEmail: 'someone-else@example.com',
    customerName: 'Other customer',
    items: [],
    subtotalNgn: 0,
    shippingNgn: 0,
    totalNgn: 0,
    paymentStatus: 'pending',
    fulfillmentStatus: 'new',
    paymentReference: 'OTHER-ORDER',
    transactionReference: 'OTHER-TXN',
    createdAt: new Date().toISOString(),
  });
  let storedWorkspace = JSON.stringify(workspace);
  let paymentAmount;
  let userEmail = 'buyer@example.com';

  Object.assign(process.env, {
    SUPABASE_URL: 'https://supabase.test',
    SUPABASE_PUBLISHABLE_KEY: 'public-key',
    UPSTASH_REDIS_REST_URL: 'https://redis.test',
    UPSTASH_REDIS_REST_TOKEN: 'redis-token',
    MONNIFY_API_KEY: 'monnify-key',
    MONNIFY_SECRET_KEY: 'monnify-secret',
    MONNIFY_CONTRACT_CODE: 'contract-code',
    MONNIFY_BASE_URL: 'https://sandbox.monnify.com',
    PUBLIC_SITE_URL: 'https://farmcox.example',
  });

  globalThis.fetch = async (url, options = {}) => {
    const target = String(url);
    if (target === 'https://supabase.test/auth/v1/user') {
      return responseFor(200, { id: 'buyer-id', email: userEmail });
    }
    if (target === 'https://redis.test') {
      const command = JSON.parse(options.body);
      if (command[0] === 'GET') return responseFor(200, { result: storedWorkspace });
      if (command[0] === 'SET') {
        storedWorkspace = command[2];
        return responseFor(200, { result: 'OK' });
      }
    }
    if (target === 'https://sandbox.monnify.com/api/v1/auth/login') {
      return responseFor(200, { requestSuccessful: true, responseBody: { accessToken: 'monnify-access-token' } });
    }
    if (target === 'https://sandbox.monnify.com/api/v1/merchant/transactions/init-transaction') {
      const payload = JSON.parse(options.body);
      paymentAmount = payload.amount;
      return responseFor(200, {
        requestSuccessful: true,
        responseBody: {
          transactionReference: 'TXN-1',
          paymentReference: payload.paymentReference,
          checkoutUrl: 'https://sandbox.sdk.monnify.com/checkout/TXN-1',
        },
      });
    }
    if (target === 'https://sandbox.monnify.com/api/v2/transactions/TXN-1') {
      return responseFor(200, {
        requestSuccessful: true,
        responseBody: {
          transactionReference: 'TXN-1',
          paymentReference: JSON.parse(storedWorkspace).orders[0].paymentReference,
          amountPaid: '1050.00',
          currency: 'NGN',
          paymentStatus: 'PAID',
        },
      });
    }
    throw new Error(`Unexpected test request: ${target}`);
  };

  try {
    const created = await invoke('POST', {
      customerName: 'Buyer Name',
      customerPhone: '+2348000000000',
      deliveryAddress: '2 Farm Road, Lagos',
      items: [{ productId: 'p1', quantity: 1, unitPriceNgn: 1 }],
    });
    assert.equal(created.status, 201);
    assert.equal(paymentAmount, 1050);
    assert.equal(created.body.checkoutUrl, 'https://sandbox.sdk.monnify.com/checkout/TXN-1');
    assert.equal('transactionReference' in created.body.order, false);

    const listed = await invoke('GET');
    assert.equal(listed.status, 200);
    assert.equal(listed.body.orders.length, 1);
    assert.equal(listed.body.orders[0].customerEmail, 'buyer@example.com');

    const verified = await invoke('POST', { action: 'verify', reference: created.body.order.reference });
    assert.equal(verified.status, 200);
    assert.equal(verified.body.order.paymentStatus, 'paid');
    assert.equal(JSON.parse(storedWorkspace).products[0].stock, 4);

    userEmail = 'someone-else@example.com';
    const otherCustomer = await invoke('GET');
    assert.deepEqual(otherCustomer.body.orders.map((order) => order.reference), ['OTHER-ORDER']);
  } finally {
    globalThis.fetch = originalFetch;
    for (const [key, value] of Object.entries(env)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
