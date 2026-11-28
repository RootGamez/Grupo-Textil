import { describe, expect, it } from 'vitest';
import {
  MOVEMENT_DIRECTION,
  MOVEMENT_TYPE_LABELS,
  adjustmentDelta,
  movementDeltaError,
  signedQty,
} from './inventory';
import { MOVEMENT_TYPES } from './types';

describe('signedQty', () => {
  it('entradas suman y salidas restan', () => {
    expect(signedQty('production', 5)).toBe(5);
    expect(signedQty('sale', 2)).toBe(-2);
    expect(signedQty('sale_void', 2)).toBe(2);
    expect(signedQty('transfer_out', 3)).toBe(-3);
    expect(signedQty('transfer_in', 3)).toBe(3);
    expect(signedQty('order_delivery', 4)).toBe(-4);
    expect(signedQty('return', 1)).toBe(1);
  });

  it('el ajuste no tiene signo fijo: se calcula con adjustmentDelta', () => {
    expect(() => signedQty('adjustment', 1)).toThrow(/adjustmentDelta/);
  });

  it('rechaza cantidades no positivas o no enteras', () => {
    expect(() => signedQty('sale', 0)).toThrow(RangeError);
    expect(() => signedQty('sale', -1)).toThrow(RangeError);
    expect(() => signedQty('sale', 1.5)).toThrow(RangeError);
  });
});

describe('adjustmentDelta', () => {
  it('conteo físico − stock del sistema', () => {
    expect(adjustmentDelta(10, 7)).toBe(-3);
    expect(adjustmentDelta(-2, 4)).toBe(6);
    expect(adjustmentDelta(5, 5)).toBe(0);
  });

  it('rechaza conteos negativos o no enteros', () => {
    expect(() => adjustmentDelta(5, -1)).toThrow(RangeError);
    expect(() => adjustmentDelta(5, 1.5)).toThrow(RangeError);
  });
});

describe('movementDeltaError (mismo criterio que el CHECK SQL)', () => {
  it('acepta el signo correcto por tipo', () => {
    expect(movementDeltaError('production', 3)).toBeNull();
    expect(movementDeltaError('sale', -1)).toBeNull();
    expect(movementDeltaError('adjustment', -4)).toBeNull();
    expect(movementDeltaError('adjustment', 4)).toBeNull();
  });

  it('rechaza signo incorrecto, cero y no enteros', () => {
    expect(movementDeltaError('production', -3)).toMatch(/positiv/);
    expect(movementDeltaError('sale', 1)).toMatch(/negativ/);
    expect(movementDeltaError('adjustment', 0)).toMatch(/distint/);
    expect(movementDeltaError('production', 1.5)).toMatch(/entero/);
  });

  it('cubre todos los tipos con dirección y etiqueta', () => {
    for (const type of MOVEMENT_TYPES) {
      expect(MOVEMENT_DIRECTION[type]).toBeDefined();
      expect(MOVEMENT_TYPE_LABELS[type]).toBeTruthy();
    }
  });
});
