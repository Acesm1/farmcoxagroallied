export class OrderValidationError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function priceOrder(products, requestedItems, shippingNgn) {
  if (!Array.isArray(requestedItems) || requestedItems.length < 1 || requestedItems.length > 50) {
    throw new OrderValidationError('Select between 1 and 50 products.');
  }

  const quantities = new Map();
  for (const item of requestedItems) {
    const productId = String(item?.productId || '');
    const quantity = Number(item?.quantity);
    if (!productId || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 100) {
      throw new OrderValidationError('Each order item must have a valid product and quantity.');
    }
    const combined = (quantities.get(productId) || 0) + quantity;
    if (combined > 100) throw new OrderValidationError('Order quantity cannot exceed 100 per product.');
    quantities.set(productId, combined);
  }

  const items = [];
  for (const [productId, quantity] of quantities) {
    const product = products.find((item) => item.id === productId && item.published);
    if (!product || product.priceNgn < 1) {
      throw new OrderValidationError('A selected product is no longer available for online ordering.');
    }
    if (product.stock !== null && quantity > product.stock) {
      throw new OrderValidationError(`${product.name} does not have enough stock for this order.`, 409);
    }
    items.push({
      productId: product.id,
      name: product.name,
      quantity,
      unitPriceNgn: product.priceNgn,
    });
  }

  const subtotalNgn = items.reduce((total, item) => total + item.quantity * item.unitPriceNgn, 0);
  const total = subtotalNgn + shippingNgn;
  if (!Number.isSafeInteger(total) || total < 20) {
    throw new OrderValidationError('Online orders must total at least NGN 20.');
  }
  return { items, subtotalNgn, shippingNgn, totalNgn: total };
}
