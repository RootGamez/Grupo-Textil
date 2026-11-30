import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { StockRow } from '@fa/shared';
import { filterProducts, findProduct, groupStockByProduct, productLevel, qtyIn, stockItemsFromDraft, stockLevel } from './stockCards';

const row = (variantId: number, productId: number, name: string, size: string, color: string, byLocation: Record<number, number>): StockRow => ({
  variantId,
  productId,
  productName: name,
  size,
  color,
  variantLabel: [size, color].filter(Boolean).join(' / '),
  sku: null,
  coverImageKey: null,
  byLocation,
  total: Object.values(byLocation).reduce((a, b) => a + b, 0),
});

const rows = [
  row(1, 10, 'Polo Pique', 'XL', '', { 1: 2, 2: 1 }),
  row(2, 10, 'Polo Pique', 'S', '', { 1: 4 }),
  row(3, 10, 'Polo Pique', 'M', '', { 1: 0 }),
  row(4, 10, 'Polo Pique', 'L', '', { 1: -2, 2: 9 }),
  row(5, 20, 'Camisa Ñandú', 'M', 'Blanco', { 1: 5 }),
  row(6, 20, 'Camisa Ñandú', 'M', 'Azul', { 1: 1 }),
];

describe('stockLevel', () => {
  it('clasifica negativo, cero, poco y normal', () => {
    assert.equal(stockLevel(-1), 'negative');
    assert.equal(stockLevel(0), 'zero');
    assert.equal(stockLevel(3), 'low');
    assert.equal(stockLevel(4), 'ok');
  });
});

describe('groupStockByProduct', () => {
  it('ordena las tallas S, M, L, XL y suma el total del puesto', () => {
    const [polo] = groupStockByProduct(rows, [1]);
    assert.deepEqual(polo!.variants.map((v) => v.size), ['S', 'M', 'L', 'XL']);
    assert.equal(polo!.total, 4);
    assert.equal(polo!.negativeCount, 1);
    assert.equal(polo!.lowCount, 1);
  });

  it('suma varios puestos y no esconde un negativo de un puesto en la suma', () => {
    const [polo] = groupStockByProduct(rows, [1, 2]);
    assert.equal(polo!.total, 14);
    assert.equal(polo!.negativeCount, 1);
    assert.equal(polo!.variants.find((v) => v.size === 'L')!.qty, 7);
    assert.equal(qtyIn(rows[3]!, [1, 2]), 7);
  });

  it('agrupa por color cuando hay colores', () => {
    const camisa = groupStockByProduct(rows, [1]).find((p) => p.productId === 20)!;
    assert.deepEqual(camisa.colors.map((c) => [c.color, c.total]), [['Azul', 1], ['Blanco', 5]]);
  });
});

describe('filterProducts', () => {
  const products = groupStockByProduct(rows, [1]);
  it('busca sin tildes ni mayúsculas, también por color', () => {
    assert.deepEqual(filterProducts(products, rows, { search: 'nandu', onlyNegative: false }).map((p) => p.productId), [20]);
    assert.deepEqual(filterProducts(products, rows, { search: 'AZUL', onlyNegative: false }).map((p) => p.productId), [20]);
  });
  it('solo negativos', () => {
    assert.deepEqual(filterProducts(products, rows, { search: '', onlyNegative: true }).map((p) => p.productId), [10]);
  });
});

describe('stockItemsFromDraft', () => {
  it('descarta ceros, negativos y decimales', () => {
    assert.deepEqual(stockItemsFromDraft({ 1: 3, 2: 0, 3: -1, 4: 1.5 }), [{ variantId: 1, quantity: 3 }]);
  });
});

describe('productLevel', () => {
  const [polo, camisa] = groupStockByProduct(rows, [1]);
  it('un negativo en cualquier talla marca el producto', () => {
    assert.equal(productLevel(polo!), 'negative');
  });
  it('clasifica por el total cuando no hay negativos', () => {
    assert.equal(productLevel(camisa!), 'ok');
    assert.equal(productLevel({ ...camisa!, total: 3 }), 'low');
    assert.equal(productLevel({ ...camisa!, total: 0 }), 'zero');
  });
});

describe('findProduct', () => {
  const products = groupStockByProduct(rows, [1]);
  it('encuentra por id y devuelve undefined si no existe', () => {
    assert.equal(findProduct(products, 20)?.name, 'Camisa Ñandú');
    assert.equal(findProduct(products, 99), undefined);
  });
});
