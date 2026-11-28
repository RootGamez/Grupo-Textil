import type { ReportQuery } from '@fa/shared';
import { utcWindow } from './report-range';

/**
 * Consultas de los reportes. Reglas comunes:
 *  - ingresos = ventas no anuladas + abonos no anulados (cada parte por su
 *    `created_at` y su `location_id`); un pedido nunca genera venta.
 *  - ventana UTC semiabierta sobre `created_at` (usa los índices por fecha); el
 *    día/hora local sale de `-5 hours` (Lima, UTC-5 fijo).
 *  - gastos = `deleted_at IS NULL`; `date` ya es día local. Con `locationId`
 *    solo cuentan los gastos de ese puesto (los generales quedan fuera).
 */

const LIMA_SHIFT = "'-5 hours'";
export const HOUR_KEY = `CAST(strftime('%H', s.created_at, ${LIMA_SHIFT}) AS INTEGER)`;

interface Clause {
  sql: string;
  binds: Array<string | number>;
}

const withLocation = (clause: Clause, column: string, q: ReportQuery): Clause =>
  q.locationId === undefined
    ? clause
    : { sql: `${clause.sql} AND ${column} = ?`, binds: [...clause.binds, q.locationId] };

/** Ventas (alias `s`) o abonos (alias `p`) no anulados del período. */
function incomeClause(alias: 's' | 'p', q: ReportQuery): Clause {
  const { fromUtc, toUtc } = utcWindow(q);
  return withLocation(
    { sql: `${alias}.voided_at IS NULL AND ${alias}.created_at >= ? AND ${alias}.created_at < ?`, binds: [fromUtc, toUtc] },
    `${alias}.location_id`,
    q,
  );
}

function expenseClause(q: ReportQuery): Clause {
  return withLocation({ sql: 'e.deleted_at IS NULL AND e.date >= ? AND e.date <= ?', binds: [q.from, q.to] }, 'e.location_id', q);
}

/** Totales del período en una sola fila (ventas, descuento, abonos y gastos). */
export function totalsStatement(db: D1Database, q: ReportQuery): D1PreparedStatement {
  const s = incomeClause('s', q);
  const p = incomeClause('p', q);
  const e = expenseClause(q);
  return db
    .prepare(
      `SELECT (SELECT COUNT(*) FROM sales s WHERE ${s.sql}) AS salesCount,
              (SELECT COALESCE(SUM(s.total_cents), 0) FROM sales s WHERE ${s.sql}) AS salesCents,
              (SELECT COALESCE(SUM(s.list_total_cents - s.total_cents), 0) FROM sales s WHERE ${s.sql}) AS discountCents,
              (SELECT COALESCE(SUM(p.amount_cents), 0) FROM order_payments p WHERE ${p.sql}) AS orderPaymentsCents,
              (SELECT COALESCE(SUM(e.amount_cents), 0) FROM expenses e WHERE ${e.sql}) AS expensesCents`,
    )
    .bind(...s.binds, ...s.binds, ...s.binds, ...p.binds, ...e.binds);
}

export function incomeByDayStatement(db: D1Database, q: ReportQuery): D1PreparedStatement {
  const s = incomeClause('s', q);
  const p = incomeClause('p', q);
  return db
    .prepare(
      `SELECT day, SUM(cents) AS cents FROM (
         SELECT date(s.created_at, ${LIMA_SHIFT}) AS day, s.total_cents AS cents FROM sales s WHERE ${s.sql}
         UNION ALL
         SELECT date(p.created_at, ${LIMA_SHIFT}), p.amount_cents FROM order_payments p WHERE ${p.sql}
       ) GROUP BY day`,
    )
    .bind(...s.binds, ...p.binds);
}

export function expensesByDayStatement(db: D1Database, q: ReportQuery): D1PreparedStatement {
  const e = expenseClause(q);
  return db
    .prepare(`SELECT e.date AS day, SUM(e.amount_cents) AS cents FROM expenses e WHERE ${e.sql} GROUP BY e.date`)
    .bind(...e.binds);
}

/** Productos vendidos (líneas de ventas no anuladas); el descuento es (lista − real) × cantidad. */
export function topProductsStatement(
  db: D1Database,
  q: ReportQuery,
  orderBy: 'quantity' | 'amount',
  limit: number,
): D1PreparedStatement {
  const s = incomeClause('s', q);
  const order =
    orderBy === 'quantity'
      ? 'quantity DESC, totalCents DESC, si.description ASC'
      : 'totalCents DESC, quantity DESC, si.description ASC';
  return db
    .prepare(
      `SELECT si.description AS description, si.variant_label AS variantLabel, SUM(si.quantity) AS quantity,
              SUM(si.line_total_cents) AS totalCents,
              SUM((si.list_unit_price_cents - si.unit_price_cents) * si.quantity) AS discountCents
         FROM sale_items si JOIN sales s ON s.id = si.sale_id
        WHERE ${s.sql}
        GROUP BY si.description, si.variant_label
        ORDER BY ${order} LIMIT ?`,
    )
    .bind(...s.binds, limit);
}

/** Ingresos por puesto: ventas y abonos cobrados en cada uno (los puestos inactivos solo si tuvieron actividad). */
export function byLocationStatement(db: D1Database, q: ReportQuery): D1PreparedStatement {
  const { fromUtc, toUtc } = utcWindow(q);
  const filter = q.locationId === undefined ? '' : ' AND l.id = ?';
  return db
    .prepare(
      `SELECT l.id AS locationId, l.name AS name, COALESCE(s.n, 0) AS salesCount, COALESCE(s.cents, 0) AS salesCents,
              COALESCE(p.cents, 0) AS orderPaymentsCents, COALESCE(s.discount, 0) AS discountCents
         FROM locations l
         LEFT JOIN (SELECT location_id, COUNT(*) AS n, SUM(total_cents) AS cents, SUM(list_total_cents - total_cents) AS discount
                      FROM sales WHERE voided_at IS NULL AND created_at >= ?1 AND created_at < ?2 GROUP BY location_id) s
                ON s.location_id = l.id
         LEFT JOIN (SELECT location_id, SUM(amount_cents) AS cents
                      FROM order_payments WHERE voided_at IS NULL AND created_at >= ?1 AND created_at < ?2 GROUP BY location_id) p
                ON p.location_id = l.id
        WHERE (l.is_active = 1 OR s.n > 0 OR p.cents > 0)${filter}
        ORDER BY l.display_order, l.id`,
    )
    .bind(fromUtc, toUtc, ...(q.locationId === undefined ? [] : [q.locationId]));
}

export function discountsBySellerStatement(db: D1Database, q: ReportQuery): D1PreparedStatement {
  const s = incomeClause('s', q);
  return db
    .prepare(
      `SELECT s.created_by AS userId, COALESCE(u.name, 'Sin vendedor') AS name, COUNT(*) AS salesCount,
              SUM(s.list_total_cents) AS listTotalCents, SUM(s.total_cents) AS totalCents,
              SUM(s.list_total_cents - s.total_cents) AS discountCents
         FROM sales s LEFT JOIN users u ON u.id = s.created_by
        WHERE ${s.sql}
        GROUP BY s.created_by
        ORDER BY discountCents DESC, name ASC`,
    )
    .bind(...s.binds);
}

/** Pedidos abiertos con saldo > 0 (foto actual, sin rango). `today` = día local para los vencidos. */
export function receivablesStatement(db: D1Database, locationId: number | undefined, today: string): D1PreparedStatement {
  const filter = locationId === undefined ? '' : ' AND o.location_id = ?';
  return db
    .prepare(
      `SELECT COUNT(*) AS ordersCount, COALESCE(SUM(balance), 0) AS balanceCents,
              COUNT(CASE WHEN due_date IS NOT NULL AND due_date < ? THEN 1 END) AS overdueCount
         FROM (SELECT o.due_date,
                      o.total_cents - COALESCE((SELECT SUM(x.amount_cents) FROM order_payments x
                                                 WHERE x.order_id = o.id AND x.voided_at IS NULL), 0) AS balance
                 FROM orders o WHERE o.status IN ('pending', 'in_production', 'ready')${filter})
        WHERE balance > 0`,
    )
    .bind(today, ...(locationId === undefined ? [] : [locationId]));
}

/** Ingresos por método de pago (ventas + abonos). */
export function byPaymentStatement(db: D1Database, q: ReportQuery): D1PreparedStatement {
  const s = incomeClause('s', q);
  const p = incomeClause('p', q);
  return db
    .prepare(
      `SELECT m.payment_method AS paymentMethod, COALESCE(pm.label, m.payment_method) AS label,
              SUM(m.n) AS count, SUM(m.cents) AS totalCents
         FROM (SELECT s.payment_method, COUNT(*) AS n, SUM(s.total_cents) AS cents FROM sales s WHERE ${s.sql} GROUP BY s.payment_method
               UNION ALL
               SELECT p.payment_method, COUNT(*), SUM(p.amount_cents) FROM order_payments p WHERE ${p.sql} GROUP BY p.payment_method) m
         LEFT JOIN payment_methods pm ON pm.key = m.payment_method
        GROUP BY m.payment_method
        ORDER BY totalCents DESC, COALESCE(pm.display_order, 999) ASC`,
    )
    .bind(...s.binds, ...p.binds);
}

/** Ventas por hora local (0-23). */
export function salesByHourStatement(db: D1Database, q: ReportQuery): D1PreparedStatement {
  const s = incomeClause('s', q);
  return db
    .prepare(
      `SELECT ${HOUR_KEY} AS key, COUNT(*) AS salesCount, SUM(s.total_cents) AS totalCents
         FROM sales s WHERE ${s.sql} GROUP BY key`,
    )
    .bind(...s.binds);
}

export function expensesByCategoryStatement(db: D1Database, q: ReportQuery): D1PreparedStatement {
  const e = expenseClause(q);
  return db
    .prepare(
      `SELECT c.id AS categoryId, c.name AS name, c.parent_id AS parentId, c.color AS color,
              p.name AS parentName, p.color AS parentColor, SUM(e.amount_cents) AS totalCents
         FROM expenses e
         JOIN expense_categories c ON c.id = e.category_id
         LEFT JOIN expense_categories p ON p.id = c.parent_id
        WHERE ${e.sql}
        GROUP BY c.id`,
    )
    .bind(...e.binds);
}

/** Variantes con stock negativo (vendidas sin stock cargado), las más negativas primero. */
export function negativeStockStatement(db: D1Database, locationId: number | undefined): D1PreparedStatement {
  const filter = locationId === undefined ? '' : ' AND il.location_id = ?';
  return db
    .prepare(
      `SELECT il.variant_id AS variantId, il.location_id AS locationId, p.name AS productName,
              TRIM(v.size || CASE WHEN v.size <> '' AND v.color <> '' THEN ' / ' ELSE '' END || v.color) AS variantLabel,
              il.quantity AS quantity
         FROM inventory_levels il
         JOIN product_variants v ON v.id = il.variant_id
         JOIN products p ON p.id = v.product_id
        WHERE il.quantity < 0${filter}
        ORDER BY il.quantity ASC, p.name ASC, il.variant_id ASC`,
    )
    .bind(...(locationId === undefined ? [] : [locationId]));
}
