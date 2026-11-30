import type { LinesSummary } from '@fa/shared';
import { ORDER_INSERT_SQL } from './order-code';
import type { PricedLineData } from './sale-pricing';
import { insertLineStatement } from './sale-statements';
import { classifyUniqueClash, MAX_NUMBERING_ATTEMPTS } from './sale-unique';

export interface NewOrderPayment {
  clientUuid: string;
  amountCents: number;
  paymentMethod: string;
  note: string;
  /** Caja abierta del puesto donde se cobra (obligatoria en efectivo; opcional en el resto). */
  sessionId: number | null;
}

export interface NewOrder {
  clientUuid: string;
  locationId: number;
  customerId: number | null;
  customerName: string;
  customerPhone: string;
  quoteId: number | null;
  dueDate: string | null;
  notes: string;
  userId: number;
  lines: readonly PricedLineData[];
  totals: LinesSummary;
  payment: NewOrderPayment | null;
}

export type OrderInsertResult = 'created' | 'existing' | 'session_closed';

/** Pedido abierto (admite cambios de líneas y abonos). */
export const OPEN_STATUSES_SQL = "('pending', 'in_production', 'ready')";

/** Σ abonos no anulados del pedido `alias.id`. */
export const paidCentsSql = (alias: string): string =>
  `COALESCE((SELECT SUM(x.amount_cents) FROM order_payments x WHERE x.order_id = ${alias}.id AND x.voided_at IS NULL), 0)`;

function buildOrderBatch(db: D1Database, order: NewOrder): D1PreparedStatement[] {
  const sessionId = order.payment?.sessionId ?? null;
  // Si el abono es en efectivo y la caja se cerró entre medio, el pedido NO se crea (changes = 0).
  const header = db
    .prepare(`${ORDER_INSERT_SQL} WHERE (? IS NULL OR EXISTS (SELECT 1 FROM cash_sessions WHERE id = ? AND closed_at IS NULL))`)
    .bind(
      order.locationId,
      order.customerId,
      order.customerName,
      order.customerPhone,
      order.quoteId,
      order.totals.listTotalCents,
      order.totals.totalCents,
      order.dueDate,
      order.notes,
      order.clientUuid,
      order.userId,
      sessionId,
      sessionId,
    );
  const items = order.lines.map((line) => insertLineStatement(db, 'order', line, 'p.client_uuid = ?', [order.clientUuid]));
  const payment = order.payment
    ? [
        db
          .prepare(
            `INSERT INTO order_payments (order_id, location_id, cash_session_id, amount_cents, payment_method, note, client_uuid, created_by)
             SELECT o.id, o.location_id, ?, ?, ?, ?, ?, ? FROM orders o WHERE o.client_uuid = ?`,
          )
          .bind(
            order.payment.sessionId,
            order.payment.amountCents,
            order.payment.paymentMethod,
            order.payment.note,
            order.payment.clientUuid,
            order.userId,
            order.clientUuid,
          ),
      ]
    : [];
  return [header, ...items, ...payment];
}

/**
 * Pedido + líneas + abono inicial en UN solo `DB.batch`. Choque en
 * `client_uuid` ⇒ ya existía; choque de número ⇒ reintento. No mueve stock.
 */
export async function insertOrder(db: D1Database, order: NewOrder): Promise<OrderInsertResult> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const [header] = await db.batch(buildOrderBatch(db, order));
      return header!.meta.changes === 0 ? 'session_closed' : 'created';
    } catch (err) {
      const clash = classifyUniqueClash(err);
      if (clash === 'client_uuid') return 'existing';
      if (clash !== 'order_number' || attempt >= MAX_NUMBERING_ATTEMPTS) throw err;
    }
  }
}

const REPLACE_GUARD = `p.status IN ${OPEN_STATUSES_SQL} AND ${paidCentsSql('p')} <= ?`;

/**
 * Reemplaza las líneas de un pedido ABIERTO y recalcula totales. Todos los
 * statements llevan la misma guarda (abierto y nuevo total ≥ abonado), así que
 * si algo cambió entre la lectura y el batch no se aplica nada. `true` = aplicado.
 */
export async function replaceOrderLines(
  db: D1Database,
  orderId: number,
  lines: readonly PricedLineData[],
  totals: LinesSummary,
  userId: number,
): Promise<boolean> {
  const guardBinds = [orderId, totals.totalCents] as const;
  const remove = db
    .prepare(
      `DELETE FROM order_items WHERE order_id = ?1 AND EXISTS (SELECT 1 FROM orders p WHERE p.id = ?1 AND ${REPLACE_GUARD.replace('<= ?', '<= ?2')})`,
    )
    .bind(...guardBinds);
  const inserts = lines.map((line) => insertLineStatement(db, 'order', line, `p.id = ? AND ${REPLACE_GUARD}`, guardBinds));
  const update = db
    .prepare(
      `UPDATE orders SET list_total_cents = ?3, total_cents = ?4, updated_at = datetime('now'),
              updated_by = ?5
        WHERE id = ?1 AND status IN ${OPEN_STATUSES_SQL} AND ${paidCentsSql('orders')} <= ?2`,
    )
    .bind(orderId, totals.totalCents, totals.listTotalCents, totals.totalCents, userId);
  const results = await db.batch([remove, ...inserts, update]);
  return results[results.length - 1]!.meta.changes > 0;
}
