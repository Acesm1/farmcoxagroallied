import assert from 'node:assert/strict';
import test from 'node:test';
import { OrderValidationError, priceOrder } from './order-pricing.js';

const products = [
  { id: 'listed', name: 'FARMCOX Vitamin', priceNgn: 1250, stock: 5, published: true },
  { id: 'hidden', name: 'Hidden product', priceNgn: 500, stock: null, published: false },
];

test('prices from the saved catalogue and combines duplicate cart lines', () => {
  const result = priceOrder(products, [
    { productId: 'listed', quantity: 1, unitPriceNgn: 1 },
    { productId: 'listed', quantity: 2, unitPriceNgn: 1 },
  ], 50);

  assert.equal(result.subtotalNgn, 3750);
  assert.equal(result.totalNgn, 3800);
  assert.deepEqual(result.items, [{
    productId: 'listed',
    name: 'FARMCOX Vitamin',
    quantity: 3,
    unitPriceNgn: 1250,
  }]);
});

test('rejects unpublished, out-of-stock, and excessive-quantity items', () => {
  assert.throws(() => priceOrder(products, [{ productId: 'hidden', quantity: 1 }], 0), OrderValidationError);
  assert.throws(() => priceOrder(products, [{ productId: 'listed', quantity: 6 }], 0), (error) => error.status === 409);
  assert.throws(() => priceOrder(products, [
    { productId: 'listed', quantity: 100 },
    { productId: 'listed', quantity: 1 },
  ], 0), OrderValidationError);
});

test('rejects totals below Monnify minimum and invalid quantities', () => {
  assert.throws(
    () => priceOrder([{ id: 'cheap', name: 'Cheap', priceNgn: 10, stock: null, published: true }], [{ productId: 'cheap', quantity: 1 }], 0),
    OrderValidationError,
  );
  assert.throws(() => priceOrder(products, [{ productId: 'listed', quantity: 0 }], 0), OrderValidationError);
});
