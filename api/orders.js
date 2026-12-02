import { randomUUID } from 'node:crypto';
import { getAuthenticatedUser, readWorkspace, sendJson, writeWorkspace } from './_lib/workspace.js';
import { initializeMonnifyTransaction, validateMonnifyConfiguration, verifyMonnifyTransaction } from './_lib/monnify.js';
import { OrderValidationError, priceOrder } from './_lib/order-pricing.js';

function validText(value, minimum, maximum) {
  const text = String(value || '').trim();
  return text.length >= minimum && text.length <= maximum ? text : '';
}

function getSiteUrl() {
  const configured = process.env.PUBLIC_SITE_URL || (process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`);
  if (!configured) throw new Error('Set PUBLIC_SITE_URL in Vercel Environment Variables before enabling checkout.');
  const url = new URL(configured);
  if (url.protocol !== 'https:') throw new Error('PUBLIC_SITE_URL must use HTTPS.');
  return url.origin;
}

function customerOrder(order) {
  const { paymentReference, transactionReference, ...safeOrder } = order;
  return safeOrder;
}

export default async function handler(req, res) {
  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  try {
    const user = await getAuthenticatedUser(req);
    if (!user) return sendJson(res, 401, { error: 'Sign in to view or place orders.' });
    const data = await readWorkspace();

    if (req.method === 'GET') {
      const orders = data.orders
        .filter((order) => order.customerEmail === user.email)
        .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
        .map(customerOrder);
      return sendJson(res, 200, { orders });
    }

    if (req.body?.action === 'verify') {
      const reference = validText(req.body.reference, 1, 100);
      const order = data.orders.find((item) => item.reference === reference && item.customerEmail === user.email);
      if (!order) return sendJson(res, 404, { error: 'Order not found.' });
      if (order.paymentStatus === 'paid') return sendJson(res, 200, { order: customerOrder(order) });
      if (!order.transactionReference) return sendJson(res, 409, { error: 'This order does not have a payment attempt to verify.' });

      const transaction = await verifyMonnifyTransaction(order.transactionReference);
      const referencesMatch = transaction.transactionReference === order.transactionReference
        && transaction.paymentReference === order.paymentReference
        && transaction.currency === 'NGN';
      if (!referencesMatch) {
        console.error('Monnify order verification returned mismatched transaction details.');
        return sendJson(res, 409, { error: 'Payment details could not be verified. Contact FARMCOX support.' });
      }

      const amountPaid = Number(transaction.amountPaid);
      let paymentStatus = order.paymentStatus;
      if (transaction.paymentStatus === 'PAID') {
        if (!Number.isFinite(amountPaid) || amountPaid !== order.totalNgn) {
          console.error('Monnify order verification returned an unexpected payment amount.');
          return sendJson(res, 409, { error: 'Payment amount could not be verified. Contact FARMCOX support.' });
        }
        paymentStatus = 'paid';
      } else if (['FAILED', 'CANCELLED'].includes(transaction.paymentStatus)) {
        paymentStatus = 'failed';
      }

      const current = await readWorkspace();
      const currentOrder = current.orders.find((item) => item.reference === order.reference);
      if (!currentOrder) return sendJson(res, 404, { error: 'Order not found.' });
      if (currentOrder.paymentStatus === 'paid') return sendJson(res, 200, { order: customerOrder(currentOrder) });
      const orders = current.orders.map((item) => (
        item.reference === order.reference ? { ...item, paymentStatus } : item
      ));
      const products = paymentStatus === 'paid'
        ? current.products.map((product) => {
          const purchased = order.items.find((item) => item.productId === product.id);
          if (!purchased || product.stock === null) return product;
          return { ...product, stock: Math.max(0, product.stock - purchased.quantity) };
        })
        : current.products;
      const updated = await writeWorkspace({ ...current, orders, products });
      const verified = updated.orders.find((item) => item.reference === order.reference);
      return sendJson(res, 200, { order: customerOrder(verified) });
    }

    const name = validText(req.body?.customerName, 2, 120);
    const phone = validText(req.body?.customerPhone, 6, 40);
    const deliveryAddress = validText(req.body?.deliveryAddress, 8, 1000);
    if (!name || !phone || !deliveryAddress) {
      return sendJson(res, 400, { error: 'Enter your name, phone, and delivery address.' });
    }
    const { items, subtotalNgn, shippingNgn, totalNgn } = priceOrder(
      data.products,
      req.body?.items,
      data.settings.flatShippingNgn,
    );

    const reference = `FCX-${Date.now()}-${randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const order = {
      id: randomUUID(),
      reference,
      customerEmail: user.email,
      customerName: name,
      customerPhone: phone,
      deliveryAddress,
      items,
      subtotalNgn,
      shippingNgn,
      totalNgn,
      paymentStatus: 'pending',
      fulfillmentStatus: 'new',
      paymentReference: reference,
      transactionReference: '',
      createdAt: new Date().toISOString(),
    };

    const siteUrl = getSiteUrl();
    validateMonnifyConfiguration();
    const current = await readWorkspace();
    await writeWorkspace({ ...current, orders: [order, ...current.orders] });
    let payment;
    try {
      payment = await initializeMonnifyTransaction({
        amountNgn: totalNgn,
        customerName: name,
        customerEmail: user.email,
        paymentReference: reference,
        redirectUrl: `${siteUrl}/portal.html?view=store&order=${encodeURIComponent(reference)}`,
      });
    } catch (error) {
      const latest = await readWorkspace();
      await writeWorkspace({
        ...latest,
        orders: latest.orders.map((item) => item.reference === reference ? { ...item, paymentStatus: 'failed' } : item),
      });
      throw error;
    }
    const latest = await readWorkspace();
    const updated = await writeWorkspace({
      ...latest,
      orders: latest.orders.map((item) => (
        item.reference === reference ? { ...item, transactionReference: payment.transactionReference } : item
      )),
    });
    return sendJson(res, 201, {
      order: customerOrder(updated.orders.find((item) => item.reference === reference)),
      checkoutUrl: payment.checkoutUrl,
    });
  } catch (error) {
    if (error instanceof OrderValidationError) {
      return sendJson(res, error.status, { error: error.message });
    }
    console.error('Customer order request failed:', error);
    return sendJson(res, 503, { error: error.message || 'Could not process the order.' });
  }
}
