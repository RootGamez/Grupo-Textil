import type { OrderStatus } from '@fa/shared';
import type { OrderPaymentRow, OrderRow } from '../db/opsRows';
import { OPEN_STATUSES_SQL, paidCentsSql } from './sale-order-write';
import { orderDeliveryMovementsStatement } from './sale-statements';
import { classifyUniqueClash } from './sale-unique';

export interface StatusChange {
  order: OrderRow;
  to: OrderStatus;
  reason: string | undefined;
  userId: number;
  /** Admin/owner pueden entregar con saldo pendiente; el seller no. */
  allowBalance: boolean;
}

/**
 * Cambio de estado + (si entrega) movimientos `order_delivery`, en un batch.
 * El UPDATE exige que el estado siga siendo el leído (`status = from`) y, para
 * un seller, que no quede saldo. `true` = aplicado.
 */
export async function changeOrderStatus(db: D1Database, change: StatusChange): Promise<boolean> {
  const update = db
    .prepare(
      `UPDATE orders SET status = ?1, updated_at = datetime('now'), updated_by = ?2,
              delivered_at = CASE WHEN ?1 = 'delivered' THEN datetime('now') END,
              delivered_by = CASE WHEN ?1 = 'delivered' THEN ?2 END,
              cancelled_at = CASE WHEN ?1 = 'cancelled' THEN datetime('now') END,
              cancelled_by = CASE WHEN ?1 = 'cancelled' THEN ?2 END,
              cancel_reason = CASE WHEN ?1 = 'cancelled' THEN ?3 END
        WHERE id = ?4 AND status = ?5
          AND (?1 <> 'delivered' OR ?6 = 1 OR total_cents - ${paidCentsSql('orders')} <= 0)`,
    )
    .bind(
      change.to,
      change.userId,
      change.reason ?? null,
      change.order.id,
      change.order.status,
      change.allowBalance ? 1 : 0,
    );
  const [result] = await db.batch([update, orderDeliveryMovementsStatement(db, change.order.id, change.userId)]);
  return result!.meta.changes > 0;
}

export interface NewPayment {
  orderId: number;
  locationId: number;
  /** Caja abierta del puesto donde se cobra (obligatoria en efectivo). */
  sessionId: number | null;
  amountCents: number;
  paymentMethod: string;
  note: string;
  clientUuid: string;
  userId: number;
}

export type PaymentInsertResult = 'created' | 'existing' | 'refused';

/**
 * Abono atómico: se inserta solo si el pedido sigue abierto, el monto no supera
 * el saldo actual y la caja (si hay) sigue abierta. Choque en `client_uuid` ⇒
 * el abono ya existía (idempotencia).
 */
export async function insertOrderPayment(db: D1Database, p: NewPayment): Promise<PaymentInsertResult> {
  try {
    const result = await db
      .prepare(
        `INSERT INTO order_payments (order_id, location_id, cash_session_id, amount_cents, payment_method, note, client_uuid, created_by)
         SELECT o.id, ?, ?, ?, ?, ?, ?, ? FROM orders o
          WHERE o.id = ? AND o.status IN ${OPEN_STATUSES_SQL}
            AND o.total_cents - ${paidCentsSql('o')} >= ?
            AND (? IS NULL OR EXISTS (SELECT 1 FROM cash_sessions WHERE id = ? AND closed_at IS NULL))`,
      )
      .bind(
        p.locationId,
        p.sessionId,
        p.amountCents,
        p.paymentMethod,
        p.note,
        p.clientUuid,
        p.userId,
        p.orderId,
        p.amountCents,
        p.sessionId,
        p.sessionId,
      )
      .run();
    return result.meta.changes > 0 ? 'created' : 'refused';
  } catch (err) {
    if (classifyUniqueClash(err) === 'client_uuid') return 'existing';
    throw err;
  }
}

export const findPaymentByUuid = (db: D1Database, clientUuid: string): Promise<OrderPaymentRow | null> =>
  db.prepare('SELECT * FROM order_payments WHERE client_uuid = ?').bind(clientUuid).first<OrderPaymentRow>();

export const findPaymentRow = (db: D1Database, id: number): Promise<OrderPaymentRow | null> =>
  db.prepare('SELECT * FROM order_payments WHERE id = ?').bind(id).first<OrderPaymentRow>();

/**
 * Anula un abono. Un seller (`scopeLocationId` ≠ null) solo anula abonos
 * de la caja abierta de su puesto (`cash_session_id`); un admin, cualquiera.
 * `true` = aplicado.
 */
export async function voidOrderPayment(
  db: D1Database,
  id: number,
  userId: number,
  reason: string,
  scopeLocationId: number | null,
): Promise<boolean> {
  const result = await db
    .prepare(
      `UPDATE order_payments SET voided_at = datetime('now'), voided_by = ?1, void_reason = ?2
        WHERE id = ?3 AND voided_at IS NULL
          AND (?4 IS NULL OR (location_id = ?4 AND EXISTS (
                SELECT 1 FROM cash_sessions cs
                 WHERE cs.location_id = order_payments.location_id AND cs.closed_at IS NULL
                   AND cs.id = order_payments.cash_session_id)))`,
    )
    .bind(userId, reason, id, scopeLocationId)
    .run();
  return result.meta.changes > 0;
}
