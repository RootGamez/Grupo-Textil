/**
 * Inventario como libro mayor: el stock solo cambia insertando movimientos en
 * `inventory_movements`; `inventory_levels` la mantiene un trigger. Estas
 * reglas de signo son las mismas del CHECK SQL. Se permite stock negativo
 * (vender nunca se bloquea por stock); se reporta para corregir con ajuste.
 */
import type { MovementType } from './types';

export type MovementDirection = 'in' | 'out' | 'either';

export const MOVEMENT_DIRECTION: Record<MovementType, MovementDirection> = {
  production: 'in',
  sale: 'out',
  sale_void: 'in',
  transfer_out: 'out',
  transfer_in: 'in',
  adjustment: 'either',
  order_delivery: 'out',
  return: 'in',
};

export const MOVEMENT_TYPE_LABELS: Record<MovementType, string> = {
  production: 'Ingreso de producción',
  sale: 'Venta',
  sale_void: 'Venta anulada',
  transfer_out: 'Traslado (salida)',
  transfer_in: 'Traslado (entrada)',
  adjustment: 'Ajuste por conteo',
  order_delivery: 'Entrega de pedido',
  return: 'Devolución',
};

/** Cantidad positiva → delta con el signo del tipo. Para ajustes usar `adjustmentDelta`. */
export function signedQty(type: MovementType, quantity: number): number {
  if (!Number.isSafeInteger(quantity) || quantity < 1) throw new RangeError(`cantidad inválida: ${quantity}`);
  const direction = MOVEMENT_DIRECTION[type];
  if (direction === 'either') throw new RangeError('el ajuste no tiene signo fijo: usa adjustmentDelta');
  return direction === 'in' ? quantity : -quantity;
}

/** Delta de un ajuste por conteo físico (0 = no hace falta movimiento). */
export function adjustmentDelta(systemQty: number, countedQty: number): number {
  if (!Number.isSafeInteger(countedQty) || countedQty < 0) throw new RangeError(`conteo inválido: ${countedQty}`);
  return countedQty - systemQty;
}

/** Valida un delta contra su tipo (mismo criterio que la DB). Mensaje o null. */
export function movementDeltaError(type: MovementType, delta: number): string | null {
  if (!Number.isSafeInteger(delta)) return 'la cantidad debe ser un entero';
  if (delta === 0) return 'la cantidad debe ser distinta de 0';
  const direction = MOVEMENT_DIRECTION[type];
  if (direction === 'in' && delta < 0) return `${MOVEMENT_TYPE_LABELS[type]}: la cantidad debe ser positiva`;
  if (direction === 'out' && delta > 0) return `${MOVEMENT_TYPE_LABELS[type]}: la cantidad debe ser negativa`;
  return null;
}
