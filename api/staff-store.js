import { getActor, readWorkspace, sendJson, writeWorkspace } from './_lib/workspace.js';

function presentOrder(order, canViewPayments) {
  if (canViewPayments) return order;
  return {
    ...order,
    paymentStatus: 'restricted',
    paymentReference: '',
    transactionReference: '',
  };
}

export default async function handler(req, res) {
  if (!['GET', 'PUT', 'PATCH'].includes(req.method)) {
    res.setHeader('Allow', 'GET, PUT, PATCH');
    return sendJson(res, 405, { error: 'Method not allowed.' });
  }

  try {
    const actor = await getActor(req);
    if (!actor) return sendJson(res, 401, { error: 'Sign in with an approved staff account.' });
    if (actor.role !== 'admin' && actor.role !== 'staff') {
      return sendJson(res, 403, { error: 'This account cannot manage the store.' });
    }
    const data = await readWorkspace();

    if (req.method === 'GET') {
      return sendJson(res, 200, {
        products: data.products,
        orders: data.orders.map((order) => presentOrder(order, actor.canViewPayments)),
        canViewPayments: actor.canViewPayments,
      });
    }

    if (req.method === 'PUT') {
      if (!Array.isArray(req.body?.products)) return sendJson(res, 400, { error: 'Provide the updated product list.' });
      const updated = await writeWorkspace({ ...data, products: req.body.products });
      return sendJson(res, 200, { products: updated.products });
    }

    const { reference, fulfillmentStatus } = req.body || {};
    if (!['new', 'processing', 'shipped', 'complete', 'cancelled'].includes(fulfillmentStatus)) {
      return sendJson(res, 400, { error: 'Choose a valid order fulfilment status.' });
    }
    const orderExists = data.orders.some((order) => order.reference === reference);
    if (!orderExists) return sendJson(res, 404, { error: 'Order not found.' });
    const updated = await writeWorkspace({
      ...data,
      orders: data.orders.map((order) => (
        order.reference === reference ? { ...order, fulfillmentStatus } : order
      )),
    });
    return sendJson(res, 200, {
      order: presentOrder(updated.orders.find((order) => order.reference === reference), actor.canViewPayments),
    });
  } catch (error) {
    console.error('Staff store request failed:', error);
    return sendJson(res, 503, { error: error.message || 'Could not load the store workspace.' });
  }
}
