import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { VariantStock } from '@fa/shared';
import { addLine, removeLine, setQuantity, setRealPrice, type CartLine } from './posCart';
import { buildSaleInput, buildOrderInput } from './posCartInput';
import { cartBlockers, cartTotals, priceCart } from './posCartPricing';
import { buildIndex, normalizeCatalog, searchItems, stockState } from './posCatalog';
import type { PosCatalog } from './ops/types';

const variant = (id: number, size: string, color: string, quantity: number): VariantStock => ({
  id,
  productId: 1,
  size,
  color,
  sku: null,
  isActive: true,
  displayOrder: 0,
  createdAt: '',
  productName: 'Polo',
  quantity,
});

const RAW: PosCatalog = {
  products: [
    {
      id: 1,
      name: 'Polo básico',
      categoryName: 'Polos',
      tiers: [
        { minQty: 12, unitPriceCents: 2000 },
        { minQty: 1, unitPriceCents: 2500 },
      ],
      variants: [variant(11, 'L', 'Blanco', 5), variant(10, 'M', 'Blanco', -2)],
    },
    { id: 2, name: 'Sin precio', categoryName: 'Otros', tiers: [], variants: [{ ...variant(20, '', '', 1), productId: 2 }] },
  ],
  services: [],
};

const catalog = normalizeCatalog(RAW);
const index = buildIndex(catalog);
let counter = 0;
const uid = () => `u${(counter += 1)}`;

const polo = (variantId: number, quantity: number) =>
  ({ kind: 'product', productId: 1, variantId, name: 'Polo básico', variantLabel: 'x', quantity }) as const;

describe('catálogo', () => {
  it('ordena variantes por talla y escalas por cantidad', () => {
    assert.deepEqual(catalog.products[0]!.variants.map((v) => v.size), ['M', 'L']);
    assert.deepEqual(catalog.products[0]!.tiers.map((t) => t.minQty), [1, 12]);
  });
  it('busca sin tildes ni mayúsculas', () => {
    assert.equal(searchItems(catalog.products, 'BASICO').length, 1);
    assert.equal(searchItems(catalog.products, '').length, 2);
  });
  it('clasifica el stock, incluido el negativo', () => {
    assert.equal(stockState(-1), 'negative');
    assert.equal(stockState(0), 'zero');
    assert.equal(stockState(2), 'low');
    assert.equal(stockState(10), 'ok');
  });
});

describe('carrito inmutable', () => {
  it('fusiona la misma variante y no muta el original', () => {
    const first = addLine([], polo(10, 2), uid);
    const second = addLine(first, polo(10, 3), uid);
    assert.equal(first[0]!.quantity, 2);
    assert.equal(second.length, 1);
    assert.equal(second[0]!.quantity, 5);
  });
  it('cambia cantidad, precio y quita líneas', () => {
    let lines = addLine([], polo(10, 1), uid);
    lines = setQuantity(lines, 'p:10', 0);
    assert.equal(lines[0]!.quantity, 1);
    lines = setRealPrice(lines, 'p:10', 2300);
    assert.equal(lines[0]!.realUnitCents, 2300);
    assert.deepEqual(removeLine(lines, 'p:10'), []);
  });
});

describe('precios con escala por cantidad total', () => {
  it('suma variantes distintas del mismo producto para la escala', () => {
    let lines: CartLine[] = addLine([], polo(10, 6), uid);
    lines = addLine(lines, polo(11, 6), uid);
    const priced = priceCart(lines, index);
    assert.equal(priced[0]!.listUnitCents, 2000);
    assert.equal(priced[1]!.listUnitCents, 2000);
    assert.equal(cartTotals(priced).totalCents, 24000);
  });
  it('muestra el regateo: lista 25, vendido a 23', () => {
    const lines = setRealPrice(addLine([], polo(10, 2), uid), 'p:10', 2300);
    const priced = priceCart(lines, index);
    assert.equal(priced[0]!.discountCents, 400);
    assert.deepEqual(cartTotals(priced), { listTotalCents: 5000, totalCents: 4600, discountCents: 400 });
  });
  it('sugiere la siguiente escala', () => {
    const priced = priceCart(addLine([], polo(10, 3), uid), index);
    assert.equal(priced[0]!.upsell?.minQty, 12);
  });
  it('exige precio en ítems sin escalas y bloquea el carrito vacío', () => {
    const lines = addLine([], { kind: 'product', productId: 2, variantId: 20, name: 'Sin precio', variantLabel: '', quantity: 1 }, uid);
    const priced = priceCart(lines, index);
    assert.equal(priced[0]!.needsPrice, true);
    assert.equal(cartBlockers(priced).length, 1);
    assert.equal(cartBlockers([]).length, 1);
    assert.equal(cartBlockers(priceCart(setRealPrice(lines, 'p:20', 1000), index)).length, 0);
  });
  it('línea libre: lista = real y sin descuento', () => {
    const lines = addLine([], { kind: 'custom', description: 'Arreglo', quantity: 2, unitPriceCents: 500 }, uid);
    const priced = priceCart(lines, index);
    assert.equal(priced[0]!.discountCents, 0);
    assert.equal(priced[0]!.lineTotalCents, 1000);
  });
  it('marca como faltante un ítem que salió del catálogo', () => {
    const lines = addLine([], polo(999, 1), uid);
    assert.equal(priceCart(lines, index)[0]!.missing, true);
  });
});

describe('cuerpos de la API', () => {
  it('solo manda precio real cuando se tocó', () => {
    let lines = addLine([], polo(10, 2), uid);
    lines = addLine(lines, polo(11, 1), uid);
    lines = setRealPrice(lines, 'p:10', 2300);
    const body = buildSaleInput({ clientUuid: 'c', lines, paymentMethod: 'yape', customer: null });
    assert.deepEqual(body.lines.map((l) => ('unitPriceCents' in l ? l.unitPriceCents : undefined)), [2300, undefined]);
    assert.equal(body.cashReceivedCents, undefined);
  });
  it('arma el pedido con abono inicial opcional', () => {
    const lines = addLine([], polo(10, 1), uid);
    const customer = { id: null, name: 'Colegio', phone: '', document: '' };
    const sin = buildOrderInput({ clientUuid: 'o', lines, customer, dueDate: null, notes: '', initialPayment: null });
    assert.equal(sin.initialPayment, undefined);
    const con = buildOrderInput({
      clientUuid: 'o',
      lines,
      customer,
      dueDate: '2026-12-01',
      notes: '',
      initialPayment: { clientUuid: 'p', amountCents: 1000, paymentMethod: 'efectivo' },
    });
    assert.equal(con.initialPayment?.amountCents, 1000);
    assert.equal(con.customerId, undefined);
  });
});
