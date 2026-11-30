import { Hono, type Context } from 'hono';
import {
  canTransitionOrder,
  createOrderSchema,
  isOrderClosed,
  orderPaymentSchema,
  orderStatusSchema,
  orderUpdateSchema,
  paymentAmountError,
  replaceOrderLinesSchema,
  summarizeLines,
  type OrderSummaryRow,
  type PaginatedResult,
} from '@fa/shared';
import type { z } from 'zod';
import type { AppEnv } from '../env';
import type { OrderRow } from '../db/opsRows';
import { badRequest, conflict, forbidden, notFound } from '../lib/http-error';
import { parsePagination, requireIdParam } from '../lib/params';
import { requirePaymentMethod } from '../lib/payment-method-check';
import { parseBody } from '../lib/validate';
import { assertTotalWithinLimit, priceLines } from '../lib/sale-pricing';
import { discountCapFor } from '../lib/settings';
import { changeOrderStatus, findPaymentByUuid, insertOrderPayment } from '../lib/sale-order-flow';
import { buildOrderWhere } from '../lib/sale-order-filters';
import {
  findOrderRow,
  findOrderRowByUuid,
  loadOrderDetail,
  mapSummary,
  ORDER_SUMMARY_SELECT,
  paidCentsOf,
} from '../lib/sale-order-queries';
import { insertOrder, replaceOrderLines, type NewOrderPayment } from '../lib/sale-order-write';
import {
  assertLocationInScope,
  findOpenSession,
  resolveLocationId,
  sellerLocationId,
} from '../lib/session-access';
import { requireAuth } from '../middleware/auth';

/** Pedidos con abonos. Un seller solo ve y opera los de SU puesto; owner/admin todos. */
export const ordersRoutes = new Hono<AppEnv>();
ordersRoutes.use('*', requireAuth);

const CLOSED = 'El pedido ya está cerrado (entregado o cancelado)';
const NEEDS_CASH_BOX = 'Abre la caja para cobrar en efectivo';

async function respondWithOrder(c: Context<AppEnv>, row: OrderRow, status: 200 | 201 = 200): Promise<Response> {
  return c.json(await loadOrderDetail(c.env.DB, row), status);
}

async function loadOrderInScope(db: D1Database, id: number, scope: number | null): Promise<OrderRow> {
  const row = await findOrderRow(db, id);
  if (!row) throw notFound('Pedido no encontrado');
  assertLocationInScope(scope, row.location_id);
  return row;
}

async function assertRowExists(db: D1Database, table: 'customers' | 'quotes', id: number | undefined, label: string): Promise<void> {
  if (id === undefined) return;
  if (!(await db.prepare(`SELECT id FROM ${table} WHERE id = ?`).bind(id).first())) throw badRequest(`${label} no existe`);
}

ordersRoutes.get('/', async (c) => {
  const db = c.env.DB;
  const { page, pageSize } = parsePagination(c);
  const { where, params } = buildOrderWhere(c, await sellerLocationId(db, c.get('user')));
  const open = c.req.query('open') === '1';
  const [count, { results }] = await Promise.all([
    db.prepare(`SELECT COUNT(*) AS total FROM orders o ${where}`).bind(...params).first<{ total: number }>(),
    db
      .prepare(
        `${ORDER_SUMMARY_SELECT} ${where}
         ORDER BY ${open ? "o.due_date IS NULL, o.due_date ASC, o.id ASC" : 'o.created_at DESC, o.id DESC'} LIMIT ? OFFSET ?`,
      )
      .bind(...params, pageSize, (page - 1) * pageSize)
      .all<Parameters<typeof mapSummary>[0]>(),
  ]);
  const body: PaginatedResult<OrderSummaryRow> = {
    items: results.map(mapSummary),
    page,
    pageSize,
    total: count?.total ?? 0,
  };
  return c.json(body);
});

type InitialPayment = NonNullable<z.infer<typeof createOrderSchema>['initialPayment']>;

/** Valida el adelanto de un pedido nuevo y resuelve su caja (obligatoria si es en efectivo). */
async function prepareInitialPayment(
  db: D1Database,
  locationId: number,
  totalCents: number,
  initial: InitialPayment,
): Promise<NewOrderPayment> {
  const method = await requirePaymentMethod(db, initial.paymentMethod);
  const amountError = paymentAmountError(totalCents, 0, initial.amountCents);
  if (amountError) throw badRequest(`initialPayment: ${amountError}`);
  const session = await findOpenSession(db, locationId);
  if (method.isCash && !session) throw conflict(NEEDS_CASH_BOX);
  return {
    clientUuid: initial.clientUuid,
    amountCents: initial.amountCents,
    paymentMethod: method.key,
    note: initial.note,
    sessionId: session?.id ?? null,
  };
}

ordersRoutes.post('/', async (c) => {
  const body = await parseBody(c, createOrderSchema);
  const db = c.env.DB;
  const user = c.get('user');
  const scope = await sellerLocationId(db, user);

  const existing = await findOrderRowByUuid(db, body.clientUuid);
  if (existing) {
    assertLocationInScope(scope, existing.location_id);
    return respondWithOrder(c, existing);
  }

  const locationId = await resolveLocationId(db, user, body.locationId);
  await assertRowExists(db, 'customers', body.customerId, 'El cliente');
  await assertRowExists(db, 'quotes', body.quoteId, 'La cotización');
  const lines = await priceLines(db, body.lines, { maxDiscountBp: await discountCapFor(db, user) });
  const totals = summarizeLines(lines);
  assertTotalWithinLimit(totals);

  const payment = body.initialPayment ? await prepareInitialPayment(db, locationId, totals.totalCents, body.initialPayment) : null;

  const result = await insertOrder(db, {
    clientUuid: body.clientUuid,
    locationId,
    customerId: body.customerId ?? null,
    customerName: body.customerName,
    customerPhone: body.customerPhone,
    quoteId: body.quoteId ?? null,
    dueDate: body.dueDate,
    notes: body.notes,
    userId: user.id,
    lines,
    totals,
    payment,
  });
  if (result === 'session_closed') throw conflict('La caja se cerró, abre una nueva para cobrar el adelanto');
  const saved = await findOrderRowByUuid(db, body.clientUuid);
  if (!saved) throw conflict('El abono inicial ya estaba registrado en otro pedido');
  return respondWithOrder(c, saved, result === 'created' ? 201 : 200);
});

ordersRoutes.get('/:id', async (c) => {
  const db = c.env.DB;
  const row = await loadOrderInScope(db, requireIdParam(c), await sellerLocationId(db, c.get('user')));
  return respondWithOrder(c, row);
});

ordersRoutes.patch('/:id', async (c) => {
  const id = requireIdParam(c);
  const patch = await parseBody(c, orderUpdateSchema);
  const db = c.env.DB;
  const order = await loadOrderInScope(db, id, await sellerLocationId(db, c.get('user')));
  if (isOrderClosed(order.status)) throw conflict(CLOSED);
  if (patch.customerId) await assertRowExists(db, 'customers', patch.customerId, 'El cliente');

  await db
    .prepare(
      `UPDATE orders SET customer_id = ?, customer_name = ?, customer_phone = ?, due_date = ?, notes = ?,
              updated_at = datetime('now'), updated_by = ?
        WHERE id = ? AND status IN ('pending', 'in_production', 'ready')`,
    )
    .bind(
      patch.customerId === undefined ? order.customer_id : patch.customerId,
      patch.customerName ?? order.customer_name,
      patch.customerPhone ?? order.customer_phone,
      patch.dueDate === undefined ? order.due_date : patch.dueDate,
      patch.notes ?? order.notes,
      c.get('user').id,
      id,
    )
    .run();
  return respondWithOrder(c, (await findOrderRow(db, id))!);
});

ordersRoutes.put('/:id/lines', async (c) => {
  const id = requireIdParam(c);
  const body = await parseBody(c, replaceOrderLinesSchema);
  const db = c.env.DB;
  const user = c.get('user');
  const scope = await sellerLocationId(db, user);
  const order = await loadOrderInScope(db, id, scope);
  if (isOrderClosed(order.status)) throw conflict(CLOSED);

  const lines = await priceLines(db, body.lines, { maxDiscountBp: await discountCapFor(db, user) });
  const totals = summarizeLines(lines);
  assertTotalWithinLimit(totals);
  const paid = await paidCentsOf(db, id);
  // Con abonos vigentes, bajar el total es decisión de un administrador (el seller solo puede subirlo o mantenerlo).
  if (scope !== null && paid > 0 && totals.totalCents < order.total_cents) {
    throw forbidden('Solo un administrador puede bajar el total de un pedido con abonos');
  }
  if (totals.totalCents < paid) throw conflict('El nuevo total no puede ser menor a lo ya abonado');
  if (!(await replaceOrderLines(db, id, lines, totals, user.id))) throw conflict('El pedido cambió, intenta de nuevo');
  return respondWithOrder(c, (await findOrderRow(db, id))!);
});

ordersRoutes.post('/:id/status', async (c) => {
  const id = requireIdParam(c);
  const body = await parseBody(c, orderStatusSchema);
  const db = c.env.DB;
  const user = c.get('user');
  const scope = await sellerLocationId(db, user);
  const order = await loadOrderInScope(db, id, scope);
  if (isOrderClosed(order.status)) throw conflict(CLOSED);
  if (!canTransitionOrder(order.status, body.status)) {
    throw conflict(`No se puede pasar el pedido de ${order.status} a ${body.status}`);
  }
  const allowBalance = scope === null;
  if (body.status === 'delivered' && !allowBalance && order.total_cents - (await paidCentsOf(db, id)) > 0) {
    throw conflict('Cobra el saldo antes de entregar');
  }
  const applied = await changeOrderStatus(db, { order, to: body.status, reason: body.reason, userId: user.id, allowBalance });
  if (!applied) throw conflict('El pedido cambió o tiene saldo pendiente, intenta de nuevo');
  return respondWithOrder(c, (await findOrderRow(db, id))!);
});

ordersRoutes.post('/:id/payments', async (c) => {
  const id = requireIdParam(c);
  const body = await parseBody(c, orderPaymentSchema);
  const db = c.env.DB;
  const user = c.get('user');
  const scope = await sellerLocationId(db, user);
  const order = await loadOrderInScope(db, id, scope);

  const previous = await findPaymentByUuid(db, body.clientUuid);
  if (previous) {
    if (previous.order_id !== id) throw conflict('Ese clientUuid ya se usó en otro pedido');
    return respondWithOrder(c, order);
  }
  if (isOrderClosed(order.status)) throw conflict(CLOSED);

  // Se cobra en el puesto del seller; un admin puede indicar otro (por defecto, el del pedido).
  const locationId = await resolveLocationId(db, user, body.locationId ?? (scope === null ? order.location_id : undefined));
  const method = await requirePaymentMethod(db, body.paymentMethod);
  const amountError = paymentAmountError(order.total_cents, await paidCentsOf(db, id), body.amountCents);
  if (amountError) throw badRequest(amountError);
  const session = await findOpenSession(db, locationId);
  if (method.isCash && !session) throw conflict(NEEDS_CASH_BOX);

  const result = await insertOrderPayment(db, {
    orderId: id,
    locationId,
    sessionId: session?.id ?? null,
    amountCents: body.amountCents,
    paymentMethod: method.key,
    note: body.note,
    clientUuid: body.clientUuid,
    userId: user.id,
  });
  if (result === 'refused') throw conflict('No se pudo registrar el abono: el pedido o la caja cambiaron');
  return respondWithOrder(c, order, result === 'created' ? 201 : 200);
});
