import { orderBalance, type OrderDetail, type OrderStatus, type OrderSummaryRow } from '@fa/shared';
import {
  mapCustomer,
  mapOrder,
  mapOrderItem,
  mapOrderPayment,
  type CustomerRow,
  type OrderItemRow,
  type OrderPaymentRow,
  type OrderRow,
} from '../db/opsRows';
import { auditNames } from '../db/audit';
import { OPEN_STATUSES_SQL, paidCentsSql } from './sale-order-write';

/** Pedido + nombres de quien lo creó y de quien lo editó por última vez. */
const ORDER_ROW_SELECT = `SELECT o.*, ${auditNames('o', { editable: true })} FROM orders o`;
const PAYMENT_ROWS_SELECT = `SELECT p.*, ${auditNames('p')} FROM order_payments p`;

export const findOrderRow = (db: D1Database, id: number): Promise<OrderRow | null> =>
  db.prepare(`${ORDER_ROW_SELECT} WHERE o.id = ?`).bind(id).first<OrderRow>();

export const findOrderRowByUuid = (db: D1Database, clientUuid: string): Promise<OrderRow | null> =>
  db.prepare(`${ORDER_ROW_SELECT} WHERE o.client_uuid = ?`).bind(clientUuid).first<OrderRow>();

/** Σ abonos no anulados de un pedido. */
export async function paidCentsOf(db: D1Database, orderId: number): Promise<number> {
  const row = await db
    .prepare('SELECT COALESCE(SUM(amount_cents), 0) AS paid FROM order_payments WHERE order_id = ? AND voided_at IS NULL')
    .bind(orderId)
    .first<{ paid: number }>();
  return row?.paid ?? 0;
}

/** `OrderDetail`: líneas, abonos (también los anulados), saldo derivado y cliente. */
export async function loadOrderDetail(db: D1Database, row: OrderRow): Promise<OrderDetail> {
  const [items, payments, customer] = await Promise.all([
    db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').bind(row.id).all<OrderItemRow>(),
    db.prepare(`${PAYMENT_ROWS_SELECT} WHERE p.order_id = ? ORDER BY p.id`).bind(row.id).all<OrderPaymentRow>(),
    row.customer_id === null
      ? Promise.resolve(null)
      : db.prepare('SELECT * FROM customers WHERE id = ?').bind(row.customer_id).first<CustomerRow>(),
  ]);
  const mappedPayments = payments.results.map(mapOrderPayment);
  const { paidCents, balanceCents } = orderBalance(row.total_cents, mappedPayments);
  return {
    ...mapOrder(row),
    items: items.results.map(mapOrderItem),
    payments: mappedPayments,
    paidCents,
    balanceCents,
    customer: customer ? mapCustomer(customer) : null,
  };
}

export interface OrderListFilters {
  status?: OrderStatus;
  /** Pedidos abiertos (pending/in_production/ready). */
  open: boolean;
  locationId?: number;
  customerId?: number;
  /** Texto: código, cliente o teléfono. */
  search: string;
  from: string | undefined;
  to: string | undefined;
}

interface SummaryRow {
  id: number;
  code: string;
  location_id: number;
  customer_name: string;
  customer_phone: string;
  status: OrderStatus;
  total_cents: number;
  due_date: string | null;
  created_at: string;
  updated_at: string;
  updated_by: number | null;
  created_by_name: string | null;
  edited_by_name: string | null;
  paid_cents: number;
  items_summary: string;
}

export const mapSummary = (r: SummaryRow): OrderSummaryRow => ({
  id: r.id,
  code: r.code,
  locationId: r.location_id,
  customerName: r.customer_name,
  customerPhone: r.customer_phone,
  status: r.status,
  totalCents: r.total_cents,
  dueDate: r.due_date,
  createdAt: r.created_at,
  createdByName: r.created_by_name,
  editedAt: r.updated_by === null ? null : r.updated_at,
  editedByName: r.edited_by_name,
  paidCents: r.paid_cents,
  balanceCents: r.total_cents - r.paid_cents,
  itemsSummary: r.items_summary,
});

/** Subconsulta con el resumen de líneas ('2× Camisa polo, Arreglo'); alias de pedidos: `o`. */
export const ITEMS_SUMMARY_SQL = `COALESCE((SELECT group_concat(CASE WHEN i.quantity > 1 THEN i.quantity || '× ' ELSE '' END || i.description, ', ')
                 FROM order_items i WHERE i.order_id = o.id), '')`;

/** SELECT de resumen con abonado derivado (columna `paid_cents`). */
export const ORDER_SUMMARY_SELECT = `SELECT o.id, o.code, o.location_id, o.customer_name, o.customer_phone, o.status,
       o.total_cents, o.due_date, o.created_at, o.updated_at, o.updated_by, ${auditNames('o', { editable: true })},
       ${paidCentsSql('o')} AS paid_cents,
       ${ITEMS_SUMMARY_SQL} AS items_summary FROM orders o`;

export { OPEN_STATUSES_SQL };
