import { describe, expect, it } from 'vitest';
import {
  formatBasisPoints,
  meetsSellerDiscountCap,
  minSellerUnitCents,
  settingsUpdateSchema,
} from './settings';

describe('minSellerUnitCents', () => {
  it('20 % sobre S/ 25.00 deja un mínimo de S/ 20.00', () => {
    expect(minSellerUnitCents(2500, 2000)).toBe(2000);
  });
  it('redondea hacia arriba al céntimo', () => {
    // 999 × 0.8 = 799.2 → 800
    expect(minSellerUnitCents(999, 2000)).toBe(800);
  });
  it('0 bp exige el precio de lista y 10000 bp permite cualquiera', () => {
    expect(minSellerUnitCents(1234, 0)).toBe(1234);
    expect(minSellerUnitCents(1234, 10_000)).toBe(0);
  });
});

describe('meetsSellerDiscountCap', () => {
  it('acepta el mínimo exacto y rechaza un céntimo menos', () => {
    expect(meetsSellerDiscountCap(2500, 2000, 2000)).toBe(true);
    expect(meetsSellerDiscountCap(2500, 1999, 2000)).toBe(false);
  });
  it('acepta cobrar sobre la lista', () => {
    expect(meetsSellerDiscountCap(2500, 3000, 2000)).toBe(true);
  });
});

describe('settingsUpdateSchema', () => {
  it('valida el rango 0..10000 entero', () => {
    expect(settingsUpdateSchema.safeParse({ maxSellerDiscountBp: 0 }).success).toBe(true);
    expect(settingsUpdateSchema.safeParse({ maxSellerDiscountBp: 10_000 }).success).toBe(true);
    expect(settingsUpdateSchema.safeParse({ maxSellerDiscountBp: 10_001 }).success).toBe(false);
    expect(settingsUpdateSchema.safeParse({ maxSellerDiscountBp: -1 }).success).toBe(false);
    expect(settingsUpdateSchema.safeParse({ maxSellerDiscountBp: 12.5 }).success).toBe(false);
    expect(settingsUpdateSchema.safeParse({}).success).toBe(false);
  });
});

describe('formatBasisPoints', () => {
  it('convierte a porcentaje legible', () => {
    expect(formatBasisPoints(2000)).toBe('20');
    expect(formatBasisPoints(1250)).toBe('12.5');
  });
});
