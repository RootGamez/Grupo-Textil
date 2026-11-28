/**
 * Pedidos (servicios/confección con adelanto): estados y saldo. El saldo es
 * SIEMPRE derivado (total − Σ abonos no anulados), nunca se guarda.
 */
import type { OrderStatus } from './types';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pendiente',
  in_production: 'En producción',
  ready: 'Listo para entregar',
  delivered: 'Entregado',
  cancelled: 'Cancelado',
};

/**
 * Transiciones válidas. Se puede retroceder un paso (corrección) y saltar
 * producción (producto que ya estaba en stock). Solo se entrega desde
 * 'ready'. 'delivered' y 'cancelled' son finales.
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending: ['in_production', 'ready', 'cancelled'],
  in_production: ['pending', 'ready', 'cancelled'],
  ready: ['in_production', 'delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

export function nextOrderStatuses(from: OrderStatus): readonly OrderStatus[] {
  return ORDER_TRANSITIONS[from];
}

export function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from].includes(to);
}

/** Entregado o cancelado: ya no admite abonos, cambios de líneas ni de estado. */
export function isOrderClosed(status: OrderStatus): boolean {
  return status === 'delivered' || status === 'cancelled';
}

export interface PaymentLike {
  amountCents: number;
  voidedAt: string | null;
}

export interface OrderBalance {
  paidCents: number;
  /** total − pagado. Negativo = sobrepago (dato a corregir anulando un abono). */
  balanceCents: number;
  isPaid: boolean;
}

export function orderBalance(totalCents: number, payments: readonly PaymentLike[]): OrderBalance {
  const paidCents = payments
    .filter((payment) => payment.voidedAt === null)
    .reduce((sum, payment) => sum + payment.amountCents, 0);
  const balanceCents = totalCents - paidCents;
  return { paidCents, balanceCents, isPaid: balanceCents <= 0 };
}

/** Valida un abono nuevo contra el saldo actual. Mensaje en español o null. */
export function paymentAmountError(totalCents: number, paidCents: number, amountCents: number): string | null {
  if (!Number.isSafeInteger(amountCents)) return 'el monto debe estar en céntimos enteros';
  if (amountCents <= 0) return 'el abono debe ser mayor a 0';
  const balance = totalCents - paidCents;
  if (balance <= 0) return 'el pedido ya está pagado';
  if (amountCents > balance) return 'el abono supera el saldo pendiente';
  return null;
}

const ORDER_CODE_DIGITS = 6;

/** Número correlativo → código visible ('PED-000045'). Igual al CHECK de `orders.code`. */
export function formatOrderCode(number: number): string {
  if (!Number.isSafeInteger(number) || number < 1) throw new RangeError(`número de pedido inválido: ${number}`);
  return `PED-${String(number).padStart(ORDER_CODE_DIGITS, '0')}`;
}
