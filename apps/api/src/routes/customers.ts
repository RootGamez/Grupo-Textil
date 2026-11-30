import { Hono } from 'hono';
import {
  customerSchema,
  customerUpdateSchema,
  isAdminRole,
  type Customer,
  type OrderStatus,
  type OrderSummaryRow,
  type PaginatedResult,
} from '@fa/shared';
import type { AppEnv } from '../env';
import { mapCustomer, type CustomerRow } from '../db/rows';
import { requireAuth } from '../middleware/auth';
import { forbidden, notFound } from '../lib/http-error';
import { likePattern, parsePagination, requireIdParam } from '../lib/params';
import { buildPatch } from '../lib/sql-update';
import { ITEMS_SUMMARY_SQL } from '../lib/sale-order-queries';
import { parseBody } from '../lib/validate';

/** Venta resumida para la ficha del cliente. */
export interface CustomerSaleRow {
  id: number;
  receiptNumber: string;
  locationId: number;
  createdAt: string;
  totalCents: number;
  voidedAt: string | null;
}

export interface CustomerDetail {
  customer: Customer;
  sales: CustomerSaleRow[];
  orders: OrderSummaryRow[];
  /** Saldo por cobrar: pedidos abiertos (pendiente, en producción, listo) con saldo. */
  balanceCents: number;
}

const OPEN_STATUSES: readonly OrderStatus[] = ['pending', 'in_production', 'ready'];
const HISTORY_LIMIT = 50;

/** Clientes (CRM básico). Lo usan admin y vendedores (para ventas y pedidos). */
export const customerRoutes = new Hono<AppEnv>();
customerRoutes.use('*', requireAuth);

async function loadCustomer(db: D1Database, id: number): Promise<CustomerRow> {
  const row = await db.prepare('SELECT * FROM customers WHERE id = ?').bind(id).first<CustomerRow>();
  if (!row) throw notFound('Cliente no encontrado');
  return row;
}

customerRoutes.get('/', async (c) => {
  const { page, pageSize } = parsePagination(c, 25);
  const search = likePattern(c.req.query('search'));
  const where = search
    ? `WHERE name LIKE ?1 ESCAPE '\\' OR phone LIKE ?1 ESCAPE '\\' OR document_number LIKE ?1 ESCAPE '\\'
          OR organization LIKE ?1 ESCAPE '\\'`
    : '';
  const binds = search ? [search] : [];
  const total = await c.env.DB.prepare(`SELECT COUNT(*) AS total FROM customers ${where}`)
    .bind(...binds)
    .first<{ total: number }>();
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM customers ${where} ORDER BY name COLLATE NOCASE ASC, id ASC LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}`,
  )
    .bind(...binds)
    .all<CustomerRow>();
  const body: PaginatedResult<Customer> = {
    items: results.map(mapCustomer),
    page,
    pageSize,
    total: total?.total ?? 0,
  };
  return c.json(body);
});

customerRoutes.post('/', async (c) => {
  const body = await parseBody(c, customerSchema);
  const row = await c.env.DB.prepare(
    `INSERT INTO customers (name, phone, document_number, organization, type, notes)
     VALUES (?, ?, ?, ?, ?, ?) RETURNING *`,
  )
    .bind(body.name, body.phone, body.documentNumber, body.organization, body.type, body.notes)
    .first<CustomerRow>();
  return c.json<Customer>(mapCustomer(row!), 201);
});

/** Editar un cliente existente: solo admin/owner (todos los roles pueden buscar y crear). */
customerRoutes.patch('/:id', async (c) => {
  if (!isAdminRole(c.get('user').role)) throw forbidden('Solo un administrador puede editar clientes');
  const id = requireIdParam(c);
  const body = await parseBody(c, customerUpdateSchema);
  await loadCustomer(c.env.DB, id);
  const row = await buildPatch(
    c.env.DB,
    'customers',
    id,
    {
      name: body.name,
      phone: body.phone,
      document_number: body.documentNumber,
      organization: body.organization,
      type: body.type,
      notes: body.notes,
    },
    "updated_at = datetime('now')",
  ).first<CustomerRow>();
  return c.json<Customer>(mapCustomer(row!));
});

interface SaleRowDb {
  id: number;
  receipt_number: string;
  location_id: number;
  created_at: string;
  total_cents: number;
  voided_at: string | null;
}

interface OrderRowDb {
  id: number;
  code: string;
  location_id: number;
  customer_name: string;
  customer_phone: string;
  status: OrderStatus;
  total_cents: number;
  due_date: string | null;
  created_at: string;
  paid_cents: number;
  items_summary: string;
}

/** Ventas y pedidos del cliente; un vendedor solo ve los de su puesto. */
customerRoutes.get('/:id', async (c) => {
  const id = requireIdParam(c);
  const user = c.get('user');
  const customer = await loadCustomer(c.env.DB, id);
  const scope = isAdminRole(user.role) ? '' : 'AND location_id = ?';
  const scopeBinds = isAdminRole(user.role) ? [] : [user.locationId ?? 0];

  const [sales, orders] = await Promise.all([
    c.env.DB.prepare(
      `SELECT id, receipt_number, location_id, created_at, total_cents, voided_at FROM sales
        WHERE customer_id = ? ${scope} ORDER BY created_at DESC, id DESC LIMIT ${HISTORY_LIMIT}`,
    )
      .bind(id, ...scopeBinds)
      .all<SaleRowDb>(),
    c.env.DB.prepare(
      `SELECT o.id, o.code, o.location_id, o.customer_name, o.customer_phone, o.status, o.total_cents,
              o.due_date, o.created_at,
              COALESCE((SELECT SUM(p.amount_cents) FROM order_payments p
                         WHERE p.order_id = o.id AND p.voided_at IS NULL), 0) AS paid_cents,
              ${ITEMS_SUMMARY_SQL} AS items_summary
         FROM orders o WHERE o.customer_id = ? ${scope.replace('location_id', 'o.location_id')}
        ORDER BY o.created_at DESC, o.id DESC LIMIT ${HISTORY_LIMIT}`,
    )
      .bind(id, ...scopeBinds)
      .all<OrderRowDb>(),
  ]);

  const orderRows: OrderSummaryRow[] = orders.results.map((row) => ({
    id: row.id,
    code: row.code,
    locationId: row.location_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    status: row.status,
    totalCents: row.total_cents,
    dueDate: row.due_date,
    createdAt: row.created_at,
    paidCents: row.paid_cents,
    balanceCents: row.total_cents - row.paid_cents,
    itemsSummary: row.items_summary,
  }));
  const balanceCents = orderRows
    .filter((order) => OPEN_STATUSES.includes(order.status) && order.balanceCents > 0)
    .reduce((sum, order) => sum + order.balanceCents, 0);

  const body: CustomerDetail = {
    customer: mapCustomer(customer),
    sales: sales.results.map((row) => ({
      id: row.id,
      receiptNumber: row.receipt_number,
      locationId: row.location_id,
      createdAt: row.created_at,
      totalCents: row.total_cents,
      voidedAt: row.voided_at,
    })),
    orders: orderRows,
    balanceCents,
  };
  return c.json(body);
});
