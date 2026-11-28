import { describe, expect, it } from 'vitest';
import {
  ORDER_STATUS_LABELS,
  canTransitionOrder,
  formatOrderCode,
  isOrderClosed,
  nextOrderStatuses,
  orderBalance,
  paymentAmountError,
} from './orders';
import { ORDER_STATUSES } from './types';

describe('transiciones de estado', () => {
  it('sigue el flujo pendiente → en producción → listo → entregado', () => {
    expect(canTransitionOrder('pending', 'in_production')).toBe(true);
    expect(canTransitionOrder('in_production', 'ready')).toBe(true);
    expect(canTransitionOrder('ready', 'delivered')).toBe(true);
  });

  it('permite saltar producción (producto en stock) y volver atrás un paso', () => {
    expect(canTransitionOrder('pending', 'ready')).toBe(true);
    expect(canTransitionOrder('ready', 'in_production')).toBe(true);
    expect(canTransitionOrder('in_production', 'pending')).toBe(true);
  });

  it('solo se entrega desde "listo"', () => {
    expect(canTransitionOrder('pending', 'delivered')).toBe(false);
    expect(canTransitionOrder('in_production', 'delivered')).toBe(false);
  });

  it('se puede cancelar cualquier pedido abierto', () => {
    for (const from of ['pending', 'in_production', 'ready'] as const) {
      expect(canTransitionOrder(from, 'cancelled')).toBe(true);
    }
  });

  it('entregado y cancelado son finales', () => {
    expect(nextOrderStatuses('delivered')).toEqual([]);
    expect(nextOrderStatuses('cancelled')).toEqual([]);
    expect(isOrderClosed('delivered')).toBe(true);
    expect(isOrderClosed('ready')).toBe(false);
  });

  it('no permite "transicionar" al mismo estado', () => {
    for (const status of ORDER_STATUSES) expect(canTransitionOrder(status, status)).toBe(false);
  });

  it('tiene etiqueta en español para cada estado', () => {
    for (const status of ORDER_STATUSES) expect(ORDER_STATUS_LABELS[status]).toBeTruthy();
    expect(ORDER_STATUS_LABELS.in_production).toBe('En producción');
  });
});

describe('orderBalance', () => {
  it('saldo = total − abonos no anulados', () => {
    const balance = orderBalance(10_000, [
      { amountCents: 4000, voidedAt: null },
      { amountCents: 1000, voidedAt: '2026-11-20 10:00:00' },
      { amountCents: 2500, voidedAt: null },
    ]);
    expect(balance).toEqual({ paidCents: 6500, balanceCents: 3500, isPaid: false });
  });

  it('sin abonos el saldo es el total; pagado cuando llega a 0', () => {
    expect(orderBalance(5000, [])).toEqual({ paidCents: 0, balanceCents: 5000, isPaid: false });
    expect(orderBalance(5000, [{ amountCents: 5000, voidedAt: null }]).isPaid).toBe(true);
  });

  it('un pedido de total 0 está pagado', () => {
    expect(orderBalance(0, []).isPaid).toBe(true);
  });

  it('refleja sobrepago como saldo negativo (dato a corregir, no se oculta)', () => {
    expect(orderBalance(1000, [{ amountCents: 1500, voidedAt: null }]).balanceCents).toBe(-500);
  });
});

describe('paymentAmountError', () => {
  it('acepta abonos hasta el saldo exacto', () => {
    expect(paymentAmountError(10_000, 4000, 6000)).toBeNull();
    expect(paymentAmountError(10_000, 0, 1)).toBeNull();
  });

  it('rechaza montos que superan el saldo', () => {
    expect(paymentAmountError(10_000, 4000, 6001)).toMatch(/saldo/);
  });

  it('rechaza montos no positivos o no enteros', () => {
    expect(paymentAmountError(10_000, 0, 0)).toMatch(/mayor a 0/);
    expect(paymentAmountError(10_000, 0, 10.5)).toMatch(/céntimos/);
  });

  it('rechaza abonar a un pedido ya pagado', () => {
    expect(paymentAmountError(5000, 5000, 100)).toMatch(/pagado/);
  });
});

describe('formatOrderCode', () => {
  it('rellena a 6 dígitos con prefijo PED-', () => {
    expect(formatOrderCode(45)).toBe('PED-000045');
    expect(formatOrderCode(1_234_567)).toBe('PED-1234567');
  });

  it('rechaza números no positivos', () => {
    expect(() => formatOrderCode(0)).toThrow(RangeError);
    expect(() => formatOrderCode(2.5)).toThrow(RangeError);
  });
});
