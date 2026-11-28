import type { CashMethodTotal, CashSessionSummary, CashTopProduct } from '@fa/shared';
import type { CashSessionRow } from '../db/opsRows';

export const TOP_PRODUCTS_LIMIT = 10;

type SessionBase = Pick<CashSessionRow, 'id' | 'location_id' | 'opened_at' | 'opening_cash_cents'>;

interface SalesAgg {
  salesCount: number;
  voidedSalesCount: number;
  salesTotalCents: number;
  salesDiscountCents: number;
}

interface MethodRow extends CashMethodTotal {
  cashCents: number;
}

/** Efectivo esperado = apertura + efectivo cobrado − gastos de caja. Nunca baja de 0 (CHECK de la tabla). */
export function expectedCash(openingCents: number, cashIncomeCents: number, cashExpensesCents: number): number {
  return Math.max(0, openingCents + cashIncomeCents - cashExpensesCents);
}

/**
 * Huella de lo que alimenta el resumen. El cierre solo aplica si sigue igual
 * (nadie vendió, abonó, anuló o gastó entre el cálculo y el UPDATE).
 */
export const SESSION_FINGERPRINT_SQL = `json_array(
  (SELECT COUNT(*) FROM sales WHERE session_id = ?1),
  (SELECT COUNT(*) FROM sales WHERE session_id = ?1 AND voided_at IS NOT NULL),
  (SELECT COUNT(*) FROM order_payments WHERE cash_session_id = ?1),
  (SELECT COUNT(*) FROM order_payments WHERE cash_session_id = ?1 AND voided_at IS NOT NULL),
  (SELECT COALESCE(SUM(amount_cents), 0) FROM expenses
    WHERE session_id = ?1 AND paid_from_register = 1 AND deleted_at IS NULL))`;

export async function sessionFingerprint(db: D1Database, sessionId: number): Promise<string> {
  const row = await db.prepare(`SELECT ${SESSION_FINGERPRINT_SQL} AS fp`).bind(sessionId).first<{ fp: string }>();
  return row?.fp ?? '';
}

const SALES_SQL = `SELECT COUNT(CASE WHEN voided_at IS NULL THEN 1 END) AS salesCount,
                          COUNT(CASE WHEN voided_at IS NOT NULL THEN 1 END) AS voidedSalesCount,
                          COALESCE(SUM(CASE WHEN voided_at IS NULL THEN total_cents END), 0) AS salesTotalCents,
                          COALESCE(SUM(CASE WHEN voided_at IS NULL THEN list_total_cents - total_cents END), 0) AS salesDiscountCents
                     FROM sales WHERE session_id = ?`;

const METHODS_SQL = `SELECT m.payment_method AS paymentMethod, COALESCE(pm.label, m.payment_method) AS label,
                            SUM(m.n) AS count, SUM(m.cents) AS totalCents,
                            SUM(CASE WHEN COALESCE(pm.is_cash, 0) = 1 THEN m.cents ELSE 0 END) AS cashCents
                       FROM (SELECT payment_method, COUNT(*) AS n, SUM(total_cents) AS cents
                               FROM sales WHERE session_id = ?1 AND voided_at IS NULL GROUP BY payment_method
                             UNION ALL
                             SELECT payment_method, COUNT(*), SUM(amount_cents)
                               FROM order_payments WHERE cash_session_id = ?1 AND voided_at IS NULL GROUP BY payment_method) m
                       LEFT JOIN payment_methods pm ON pm.key = m.payment_method
                      GROUP BY m.payment_method
                      ORDER BY COALESCE(pm.display_order, 999), m.payment_method`;

const PAYMENTS_SQL = `SELECT COUNT(*) AS n, COALESCE(SUM(amount_cents), 0) AS cents
                        FROM order_payments WHERE cash_session_id = ? AND voided_at IS NULL`;

const EXPENSES_SQL = `SELECT COALESCE(SUM(amount_cents), 0) AS total FROM expenses
                       WHERE session_id = ? AND paid_from_register = 1 AND deleted_at IS NULL`;

const PRODUCTS_SQL = `SELECT si.description AS description, SUM(si.quantity) AS quantity, SUM(si.line_total_cents) AS totalCents
                        FROM sale_items si JOIN sales s ON s.id = si.sale_id
                       WHERE s.session_id = ? AND s.voided_at IS NULL
                       GROUP BY si.description
                       ORDER BY quantity DESC, totalCents DESC, si.description ASC LIMIT ?`;

/**
 * Resumen de una caja (en vivo o base del snapshot de cierre). Cuenta solo lo
 * no anulado. Los abonos entran por `cash_session_id`; el efectivo esperado
 * solo suma los métodos con `is_cash = 1`. Una lectura consistente (batch).
 */
export async function computeSessionSummary(db: D1Database, session: SessionBase): Promise<CashSessionSummary> {
  const [sales, methods, payments, expenses, products] = await db.batch([
    db.prepare(SALES_SQL).bind(session.id),
    db.prepare(METHODS_SQL).bind(session.id),
    db.prepare(PAYMENTS_SQL).bind(session.id),
    db.prepare(EXPENSES_SQL).bind(session.id),
    db.prepare(PRODUCTS_SQL).bind(session.id, TOP_PRODUCTS_LIMIT),
  ]);
  const agg = sales!.results[0] as unknown as SalesAgg;
  const payAgg = payments!.results[0] as unknown as { n: number; cents: number };
  const methodRows = methods!.results as unknown as MethodRow[];
  const cashExpensesCents = (expenses!.results[0] as unknown as { total: number }).total;
  const cashIncomeCents = methodRows.reduce((sum, m) => sum + m.cashCents, 0);

  return {
    sessionId: session.id,
    locationId: session.location_id,
    openedAt: session.opened_at,
    openingCashCents: session.opening_cash_cents,
    ...agg,
    orderPaymentsCount: payAgg.n,
    orderPaymentsCents: payAgg.cents,
    incomeCents: agg.salesTotalCents + payAgg.cents,
    byMethod: methodRows.map(({ cashCents: _cash, ...method }) => method),
    cashExpensesCents,
    topProducts: products!.results as unknown as CashTopProduct[],
    expectedCashCents: expectedCash(session.opening_cash_cents, cashIncomeCents, cashExpensesCents),
  };
}
