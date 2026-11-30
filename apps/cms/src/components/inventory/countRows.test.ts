import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { StockRow } from '@fa/shared';
import { buildCountItems, countDiff, formatDiff, groupCountRows } from './countRows';

const row = (variantId: number, size: string, color: string, byLocation: Record<number, number>): StockRow => ({
  variantId,
  productId: 1,
  productName: 'Bividí',
  size,
  color,
  variantLabel: [size, color].filter(Boolean).join(' / '),
  sku: null,
  coverImageKey: null,
  byLocation,
  total: 0,
});

describe('groupCountRows', () => {
  const stock = [row(1, 'XL', 'Negro', { 1: 4 }), row(2, 'S', 'Negro', { 1: 2 }), row(3, 'M', 'Azul', {}), row(4, 'M', 'Negro', { 2: 9 }), row(9, 'S', 'Azul', { 1: 1 })];

  it('agrupa por color y ordena tallas', () => {
    const groups = groupCountRows(stock, [1, 2, 3, 4], 1);
    assert.deepEqual(groups.map((g) => g.color), ['Azul', 'Negro']);
    assert.deepEqual(groups[1]?.rows.map((r) => r.size), ['S', 'M', 'XL']);
  });

  it('usa la cantidad del puesto (0 si falta) e ignora variantes ajenas', () => {
    const groups = groupCountRows(stock, [1, 3, 4], 1);
    assert.equal(groups[0]?.rows[0]?.systemQty, 0);
    assert.equal(groups[1]?.rows.find((r) => r.variantId === 4)?.systemQty, 0);
    assert.equal(groups.flatMap((g) => g.rows).some((r) => r.variantId === 9), false);
  });

  it('rotula "Única" sin talla', () => {
    assert.equal(groupCountRows([row(5, '', '', { 1: 1 })], [5], 1)[0]?.rows[0]?.size, 'Única');
  });
});

describe('buildCountItems', () => {
  it('omite vacíos y conserva el 0', () => {
    assert.deepEqual(buildCountItems({ 1: 3, 2: null, 3: 0 }), [
      { variantId: 1, countedQty: 3 },
      { variantId: 3, countedQty: 0 },
    ]);
  });
});

describe('diferencias', () => {
  it('calcula y formatea', () => {
    assert.equal(countDiff(null, 3), null);
    assert.equal(countDiff(5, 3), 2);
    assert.equal(formatDiff(2), '+2');
    assert.equal(formatDiff(-1), '−1');
    assert.equal(formatDiff(0), '0');
  });
});
