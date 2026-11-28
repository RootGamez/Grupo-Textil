import { describe, expect, it } from 'vitest';
import {
  MAX_PRICE_TIERS,
  discountPercent,
  estimateQuote,
  lineDiscountCents,
  nextTier,
  resolveServiceOptions,
  resolveTier,
  resolveTierPrice,
  retailPriceCents,
  sortTiers,
  summarizeLines,
  surchargeTotal,
  tiersError,
  type OptionGroupForSelection,
} from './pricing';
import type { PriceTier } from './types';

const POLO: PriceTier[] = [
  { minQty: 50, unitPriceCents: 1700 },
  { minQty: 1, unitPriceCents: 2500 },
  { minQty: 12, unitPriceCents: 2000 },
];

describe('resolveTierPrice / resolveTier', () => {
  it('usa el precio por menor por debajo de la primera escala por mayor', () => {
    expect(resolveTierPrice(POLO, 1)).toBe(2500);
    expect(resolveTierPrice(POLO, 11)).toBe(2500);
  });

  it('elige la escala de mayor min_qty que no supere la cantidad (bordes incluidos)', () => {
    expect(resolveTierPrice(POLO, 12)).toBe(2000);
    expect(resolveTierPrice(POLO, 49)).toBe(2000);
    expect(resolveTierPrice(POLO, 50)).toBe(1700);
    expect(resolveTierPrice(POLO, 10_000)).toBe(1700);
  });

  it('devuelve la escala aplicada completa', () => {
    expect(resolveTier(POLO, 20)).toEqual({ minQty: 12, unitPriceCents: 2000 });
  });

  it('devuelve null sin escalas o si ninguna aplica (falta la de 1)', () => {
    expect(resolveTierPrice([], 5)).toBeNull();
    expect(resolveTierPrice([{ minQty: 12, unitPriceCents: 2000 }], 3)).toBeNull();
  });

  it('rechaza cantidades no enteras o menores a 1', () => {
    expect(() => resolveTierPrice(POLO, 0)).toThrow(RangeError);
    expect(() => resolveTierPrice(POLO, -3)).toThrow(RangeError);
    expect(() => resolveTierPrice(POLO, 1.5)).toThrow(RangeError);
    expect(() => resolveTierPrice(POLO, Number.NaN)).toThrow(RangeError);
  });

  it('no muta el arreglo recibido', () => {
    const copy = POLO.map((tier) => ({ ...tier }));
    resolveTierPrice(POLO, 20);
    sortTiers(POLO);
    expect(POLO).toEqual(copy);
  });
});

describe('sortTiers / retailPriceCents / nextTier', () => {
  it('ordena por min_qty ascendente', () => {
    expect(sortTiers(POLO).map((tier) => tier.minQty)).toEqual([1, 12, 50]);
  });

  it('retailPriceCents es la escala de 1', () => {
    expect(retailPriceCents(POLO)).toBe(2500);
    expect(retailPriceCents([])).toBeNull();
  });

  it('nextTier sugiere la siguiente escala por mayor (o null si ya está en la última)', () => {
    expect(nextTier(POLO, 5)).toEqual({ minQty: 12, unitPriceCents: 2000 });
    expect(nextTier(POLO, 12)).toEqual({ minQty: 50, unitPriceCents: 1700 });
    expect(nextTier(POLO, 50)).toBeNull();
  });
});

describe('tiersError', () => {
  it('acepta escalas válidas en cualquier orden y la lista vacía (precio a consultar)', () => {
    expect(tiersError(POLO)).toBeNull();
    expect(tiersError([])).toBeNull();
  });

  it('exige la escala de min_qty = 1 (precio por menor)', () => {
    expect(tiersError([{ minQty: 12, unitPriceCents: 2000 }])).toMatch(/cantidad 1/);
  });

  it('rechaza min_qty duplicado', () => {
    expect(
      tiersError([
        { minQty: 1, unitPriceCents: 2500 },
        { minQty: 1, unitPriceCents: 2400 },
      ]),
    ).toMatch(/duplicad/);
  });

  it('rechaza que el precio suba al subir la cantidad', () => {
    expect(
      tiersError([
        { minQty: 1, unitPriceCents: 2000 },
        { minQty: 12, unitPriceCents: 2100 },
      ]),
    ).toMatch(/no puede ser mayor/);
  });

  it('rechaza valores no enteros, cero o negativos', () => {
    expect(tiersError([{ minQty: 1, unitPriceCents: 0 }])).toMatch(/precio/);
    expect(tiersError([{ minQty: 1, unitPriceCents: 10.5 }])).toMatch(/precio/);
    expect(tiersError([{ minQty: 0, unitPriceCents: 100 }])).toMatch(/cantidad/);
  });

  it(`rechaza más de ${MAX_PRICE_TIERS} escalas`, () => {
    const many = Array.from({ length: MAX_PRICE_TIERS + 1 }, (_, i) => ({ minQty: i + 1, unitPriceCents: 1000 }));
    expect(tiersError(many)).toMatch(/máximo/);
  });
});

const GROUPS: OptionGroupForSelection[] = [
  {
    id: 1,
    name: 'Tamaño',
    selection: 'single',
    isRequired: true,
    options: [
      { id: 10, label: 'Pequeño', surchargeCents: 0, isActive: true },
      { id: 11, label: 'Mediano', surchargeCents: 300, isActive: true },
      { id: 12, label: 'Gigante', surchargeCents: 900, isActive: false },
    ],
  },
  {
    id: 2,
    name: 'Ubicación',
    selection: 'multiple',
    isRequired: false,
    options: [
      { id: 20, label: 'Pecho', surchargeCents: 0, isActive: true },
      { id: 21, label: 'Espalda', surchargeCents: 200, isActive: true },
    ],
  },
];

describe('resolveServiceOptions', () => {
  it('resuelve las opciones elegidas en el orden de grupos y opciones', () => {
    const result = resolveServiceOptions(GROUPS, [21, 11, 20]);
    expect(result).toEqual({
      ok: true,
      options: [
        { optionId: 11, groupName: 'Tamaño', label: 'Mediano', surchargeCents: 300 },
        { optionId: 20, groupName: 'Ubicación', label: 'Pecho', surchargeCents: 0 },
        { optionId: 21, groupName: 'Ubicación', label: 'Espalda', surchargeCents: 200 },
      ],
    });
  });

  it('exige elegir en los grupos obligatorios', () => {
    expect(resolveServiceOptions(GROUPS, [20])).toEqual({ ok: false, error: 'Elige una opción de "Tamaño"' });
  });

  it('no permite más de una opción en un grupo de selección única', () => {
    const result = resolveServiceOptions(GROUPS, [10, 11]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/solo una opción de "Tamaño"/);
  });

  it('rechaza opciones inexistentes, inactivas o repetidas', () => {
    expect(resolveServiceOptions(GROUPS, [10, 99]).ok).toBe(false);
    expect(resolveServiceOptions(GROUPS, [12]).ok).toBe(false);
    expect(resolveServiceOptions(GROUPS, [10, 10]).ok).toBe(false);
  });

  it('acepta un servicio sin grupos y sin opciones', () => {
    expect(resolveServiceOptions([], [])).toEqual({ ok: true, options: [] });
  });

  it('surchargeTotal suma los recargos por unidad', () => {
    const result = resolveServiceOptions(GROUPS, [11, 21]);
    expect(result.ok && surchargeTotal(result.options)).toBe(500);
  });
});

describe('estimateQuote', () => {
  it('aplica la escala según la cantidad TOTAL del producto (sumando variantes)', () => {
    const quote = estimateQuote([
      { kind: 'product', productId: 1, variantId: 101, name: 'Polo', variantLabel: 'M / Blanco', slug: 'polo', quantity: 6, tiers: POLO },
      { kind: 'product', productId: 1, variantId: 102, name: 'Polo', variantLabel: 'L / Blanco', slug: 'polo', quantity: 6, tiers: POLO },
    ]);
    expect(quote.lines.map((line) => line.unitPriceCents)).toEqual([2000, 2000]);
    expect(quote.lines[0]).toMatchObject({ tierQuantity: 12, appliedMinQty: 12, lineTotalCents: 12_000 });
    expect(quote.totalCents).toBe(24_000);
    expect(quote.hasUnpricedLines).toBe(false);
  });

  it('servicio: (escala + Σ recargos) × cantidad', () => {
    const quote = estimateQuote([
      {
        kind: 'service',
        serviceId: 7,
        name: 'Bordado',
        slug: 'bordado',
        quantity: 12,
        tiers: [
          { minQty: 1, unitPriceCents: 800 },
          { minQty: 12, unitPriceCents: 600 },
        ],
        options: [
          { optionId: 11, groupName: 'Tamaño', label: 'Mediano', surchargeCents: 300 },
          { optionId: 21, groupName: 'Ubicación', label: 'Espalda', surchargeCents: 200 },
        ],
      },
    ]);
    expect(quote.lines[0]).toMatchObject({
      baseUnitPriceCents: 600,
      surchargeCents: 500,
      unitPriceCents: 1100,
      lineTotalCents: 13_200,
    });
    expect(quote.totalCents).toBe(13_200);
  });

  it('marca sin precio las líneas sin escalas y no las suma al total', () => {
    const quote = estimateQuote([
      { kind: 'product', productId: 1, name: 'Polo', quantity: 2, tiers: POLO },
      { kind: 'service', serviceId: 9, name: 'Uniforme a medida', quantity: 10, tiers: [] },
    ]);
    expect(quote.lines[1]).toMatchObject({ unitPriceCents: null, lineTotalCents: null, appliedMinQty: null });
    expect(quote.totalCents).toBe(5000);
    expect(quote.hasUnpricedLines).toBe(true);
  });

  it('no mezcla la cantidad de un producto con la de un servicio del mismo id', () => {
    const quote = estimateQuote([
      { kind: 'product', productId: 1, name: 'Polo', quantity: 6, tiers: POLO },
      { kind: 'service', serviceId: 1, name: 'Bordado', quantity: 6, tiers: [{ minQty: 1, unitPriceCents: 800 }] },
    ]);
    expect(quote.lines[0]?.tierQuantity).toBe(6);
    expect(quote.lines[0]?.unitPriceCents).toBe(2500);
  });

  it('cotización vacía = total 0', () => {
    expect(estimateQuote([])).toEqual({ lines: [], totalCents: 0, hasUnpricedLines: false });
  });

  it('rechaza cantidades inválidas', () => {
    expect(() => estimateQuote([{ kind: 'product', productId: 1, name: 'Polo', quantity: 0, tiers: POLO }])).toThrow(
      RangeError,
    );
  });

  it('soporta pedidos grandes (10k líneas) sin degradarse', () => {
    const lines = Array.from({ length: 10_000 }, (_, i) => ({
      kind: 'product' as const,
      productId: i % 50,
      name: `P${i}`,
      quantity: 1,
      tiers: POLO,
    }));
    const quote = estimateQuote(lines);
    // 50 productos × 200 unidades cada uno → todos en la escala de 50.
    expect(quote.totalCents).toBe(10_000 * 1700);
  });
});

describe('regateo: lineDiscountCents / summarizeLines / discountPercent', () => {
  it('descuento por línea = (lista − real) × cantidad', () => {
    expect(lineDiscountCents({ quantity: 3, listUnitPriceCents: 2500, unitPriceCents: 2300 })).toBe(600);
  });

  it('es negativo si se cobró por encima de la lista', () => {
    expect(lineDiscountCents({ quantity: 1, listUnitPriceCents: 2500, unitPriceCents: 2600 })).toBe(-100);
  });

  it('summarizeLines totaliza lista, real y descuento', () => {
    expect(
      summarizeLines([
        { quantity: 2, listUnitPriceCents: 2500, unitPriceCents: 2300 },
        { quantity: 1, listUnitPriceCents: 1000, unitPriceCents: 1000 },
      ]),
    ).toEqual({ listTotalCents: 6000, totalCents: 5600, discountCents: 400 });
    expect(summarizeLines([])).toEqual({ listTotalCents: 0, totalCents: 0, discountCents: 0 });
  });

  it('discountPercent con un decimal; null si no hay precio de lista', () => {
    expect(discountPercent(2500, 2300)).toBe(8);
    expect(discountPercent(3000, 2900)).toBe(3.3);
    expect(discountPercent(0, 0)).toBeNull();
  });
});
