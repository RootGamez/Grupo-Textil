import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { VariantStock } from '@fa/shared';
import { addLine, setRealPrice } from './posCart';
import { cartBlockers, minimumMessage, priceCart } from './posCartPricing';
import { buildIndex, normalizeCatalog } from './posCatalog';
import type { PosCatalog } from './ops/types';

const variant = (id: number, productId: number): VariantStock => ({
  id,
  productId,
  size: 'M',
  color: 'Blanco',
  sku: null,
  isActive: true,
  displayOrder: 0,
  createdAt: '',
  productName: 'Polo',
  quantity: 10,
});

const RAW: PosCatalog = {
  products: [
    {
      id: 1,
      name: 'Polo básico',
      categoryName: 'Polos',
      tiers: [
        { minQty: 1, unitPriceCents: 2500 },
        { minQty: 12, unitPriceCents: 2000 },
      ],
      variants: [variant(11, 1)],
    },
    { id: 2, name: 'Sin precio', categoryName: 'Otros', tiers: [], variants: [variant(20, 2)] },
  ],
  services: [],
};

const index = buildIndex(normalizeCatalog(RAW));
let counter = 0;
const uid = () => `u${(counter += 1)}`;
const CAP_20 = 2000;

const polo = (quantity: number) =>
  ({ kind: 'product', productId: 1, variantId: 11, name: 'Polo básico', variantLabel: 'M', quantity }) as const;

describe('tope de regateo en el carrito', () => {
  it('sin tope (admin/owner) nunca marca por debajo del mínimo', () => {
    const lines = setRealPrice(addLine([], polo(1), uid), 'p:11', 100);
    const [row] = priceCart(lines, index, null);
    assert.equal(row!.minUnitCents, null);
    assert.equal(row!.belowMinimum, false);
    assert.equal(cartBlockers([row!]).length, 0);
  });

  it('con tope 20 % el mínimo sale de la lista (S/ 25.00 → S/ 20.00) y el exacto es válido', () => {
    const base = addLine([], polo(1), uid);
    const [atMin] = priceCart(setRealPrice(base, 'p:11', 2000), index, CAP_20);
    assert.equal(atMin!.minUnitCents, 2000);
    assert.equal(atMin!.belowMinimum, false);
    const [below] = priceCart(setRealPrice(base, 'p:11', 1999), index, CAP_20);
    assert.equal(below!.belowMinimum, true);
  });

  it('el mínimo sigue la escala por cantidad total (12 unidades → lista 20.00, mínimo 16.00)', () => {
    const [row] = priceCart(addLine([], polo(12), uid), index, CAP_20);
    assert.equal(row!.listUnitCents, 2000);
    assert.equal(row!.minUnitCents, 1600);
  });

  it('sin tocar el precio (= lista) no hay aviso; cobrar sobre lista tampoco', () => {
    const base = addLine([], polo(1), uid);
    assert.equal(priceCart(base, index, CAP_20)[0]!.belowMinimum, false);
    assert.equal(priceCart(setRealPrice(base, 'p:11', 4000), index, CAP_20)[0]!.belowMinimum, false);
  });

  it('bloquea el cobro con mensaje mientras alguna línea baje del mínimo', () => {
    const lines = setRealPrice(addLine([], polo(1), uid), 'p:11', 1500);
    const rows = priceCart(lines, index, CAP_20);
    assert.equal(cartBlockers(rows).length, 1);
    assert.match(cartBlockers(rows)[0]!, /por debajo del mínimo/);
    assert.equal(cartBlockers(priceCart(setRealPrice(lines, 'p:11', 2000), index, CAP_20)).length, 0);
  });

  it('líneas libres e ítems sin precio de lista no tienen tope', () => {
    const custom = addLine([], { kind: 'custom', description: 'Arreglo', quantity: 1, unitPriceCents: 10 }, uid);
    assert.equal(priceCart(custom, index, CAP_20)[0]!.belowMinimum, false);
    const free = setRealPrice(
      addLine([], { kind: 'product', productId: 2, variantId: 20, name: 'Sin precio', variantLabel: '', quantity: 1 }, uid),
      'p:20',
      5,
    );
    const [row] = priceCart(free, index, CAP_20);
    assert.equal(row!.minUnitCents, null);
    assert.equal(row!.belowMinimum, false);
  });

  it('el mensaje indica el mínimo y el porcentaje', () => {
    const lines = setRealPrice(addLine([], polo(1), uid), 'p:11', 1500);
    const [row] = priceCart(lines, index, CAP_20);
    assert.match(minimumMessage(row!, CAP_20)!, /Mínimo S\/\s20\.00 c\/u \(tope de regateo 20%\)/);
    assert.equal(minimumMessage(row!, null), null);
  });
});
