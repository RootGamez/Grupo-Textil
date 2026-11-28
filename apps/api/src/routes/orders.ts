import { Hono } from 'hono';
import {
  createOrderSchema,
  orderStatusUpdateSchema,
  resolveItemPrices,
  resolvePortionPrices,
  resolveSimplePrice,
  updateOrderItemsSchema,
  type Category,
  type OrderDto,
  type OrderItem,
  type OrderItemInput,
  type OrderStatus,
  type PaginatedResult,
} from '@fa/shared';
import type { AppEnv } from '../env';
import type {
  CategoryPriceRow,
  CategoryRow,
  ItemPriceRow,
  MenuItemRow,
  OrderItemRow,
  OrderRow,
  SizeRow,
} from '../db/rows';
import {
  mapCategory,
  mapCategoryPrice,
  mapItemPrice,
  mapMenuItem,
  mapOrder,
  mapOrderItem,
  mapSize,
} from '../db/rows';
import { generateOrderCode } from '../lib/order-code';
import { badRequest, conflict, notFound } from '../lib/http-error';
import { parseBody } from '../lib/validate';
import { parsePositiveInt, requireIdParam } from '../lib/params';
import { requireAuth, requireRole } from '../middleware/auth';

export const ordersRoutes = new Hono<AppEnv>();

const PAGE_SIZE_DEFAULT = 24;
const ORDER_STATUSES: OrderStatus[] = ['pending', 'confirmed', 'cancelled'];

export interface OrderLine {
  itemId: number;
  nameEs: string;
  nameEn: string;
  sizeLabel: string | null;
  unitPrice: number;
  quantity: number;
}

export interface PricingContext {
  itemById: Map<number, MenuItemRow>;
  categoryById: Map<number, CategoryRow>;
  categoryPriceRows: CategoryPriceRow[];
  itemPriceRows: ItemPriceRow[];
  sizeById: Map<number, SizeRow>;
}

/**
 * Carga en bulk (sin N+1) todo lo que hace falta para tasar un carrito. Solo
 * considera ítems activos.
 */
export async function loadPricingContext(
  db: D1Database,
  inputs: OrderItemInput[],
): Promise<PricingContext> {
  const itemIds = [...new Set(inputs.map((i) => i.itemId))];
  const { results: itemRows } = await db
    .prepare(
      `SELECT * FROM menu_items WHERE id IN (${itemIds.map(() => '?').join(',')}) AND is_active = 1`,
    )
    .bind(...itemIds)
    .all<MenuItemRow>();

  const categoryIds = [...new Set(itemRows.map((r) => r.category_id))];
  const [categoryRowsResult, categoryPriceRowsResult, itemPriceRowsResult, sizeRowsResult] = await Promise.all([
    categoryIds.length
      ? db.prepare(`SELECT * FROM categories WHERE id IN (${categoryIds.map(() => '?').join(',')})`).bind(...categoryIds).all<CategoryRow>()
      : Promise.resolve({ results: [] as CategoryRow[] }),
    categoryIds.length
      ? db.prepare(`SELECT * FROM category_prices WHERE category_id IN (${categoryIds.map(() => '?').join(',')})`).bind(...categoryIds).all<CategoryPriceRow>()
      : Promise.resolve({ results: [] as CategoryPriceRow[] }),
    itemIds.length
      ? db.prepare(`SELECT * FROM item_prices WHERE item_id IN (${itemIds.map(() => '?').join(',')})`).bind(...itemIds).all<ItemPriceRow>()
      : Promise.resolve({ results: [] as ItemPriceRow[] }),
    db.prepare('SELECT * FROM sizes').all<SizeRow>(),
  ]);

  return {
    itemById: new Map(itemRows.map((r) => [r.id, r])),
    categoryById: new Map(categoryRowsResult.results.map((r) => [r.id, r])),
    categoryPriceRows: categoryPriceRowsResult.results,
    itemPriceRows: itemPriceRowsResult.results,
    sizeById: new Map(sizeRowsResult.results.map((r) => [r.id, r])),
  };
}

/** Precio y etiqueta (snapshot de `size_label`) de una línea ya resuelta. */
interface LinePrice {
  unitPrice: number;
  sizeLabel: string | null;
}

/** Categoría CON tamaños: el sizeId es obligatorio y debe ser un tamaño de pizza (`kind = 'size'`). */
function priceSizedLine(input: OrderItemInput, ctx: PricingContext, itemRow: MenuItemRow, category: Category): LinePrice {
  if (input.sizeId === undefined) throw badRequest(`itemId ${input.itemId} requiere sizeId`);
  const sizeRow = ctx.sizeById.get(input.sizeId);
  if (!sizeRow) throw badRequest(`sizeId ${input.sizeId} inválido`);
  const size = mapSize(sizeRow);
  if (size.kind === 'portion') throw badRequest(`sizeId ${input.sizeId} es una presentación, no un tamaño de itemId ${input.itemId}`);
  const categoryPrices = ctx.categoryPriceRows.filter((p) => p.category_id === itemRow.category_id).map(mapCategoryPrice);
  const itemPrices = ctx.itemPriceRows.filter((p) => p.item_id === input.itemId).map(mapItemPrice);
  const [resolved] = resolveItemPrices(mapMenuItem(itemRow), category, [size], categoryPrices, itemPrices);
  if (!resolved) throw badRequest(`no hay precio configurado para itemId ${input.itemId} en ese tamaño`);
  return { unitPrice: resolved.price, sizeLabel: size.labelEs };
}

/**
 * Categoría SIN tamaños: si el ítem tiene presentaciones (0012), el sizeId es
 * obligatorio y debe ser una de las suyas; precio y etiqueta salen de ahí. Si
 * no tiene, vale su precio único y se rechaza cualquier sizeId.
 */
function priceUnsizedLine(input: OrderItemInput, ctx: PricingContext, itemRow: MenuItemRow): LinePrice {
  const item = mapMenuItem(itemRow);
  const itemPrices = ctx.itemPriceRows.filter((p) => p.item_id === input.itemId).map(mapItemPrice);
  const portions = resolvePortionPrices(item, itemPrices, [...ctx.sizeById.values()].map(mapSize));
  if (portions.length === 0) {
    if (input.sizeId !== undefined) throw badRequest(`itemId ${input.itemId} no vende por tamaño`);
    return { unitPrice: resolveSimplePrice(item), sizeLabel: null };
  }
  if (input.sizeId === undefined) {
    throw badRequest(`itemId ${input.itemId} requiere elegir una presentación (sizeId)`);
  }
  const chosen = portions.find((p) => p.sizeId === input.sizeId);
  if (!chosen) {
    throw badRequest(`sizeId ${input.sizeId} no es una presentación válida para itemId ${input.itemId}`);
  }
  return { unitPrice: chosen.price, sizeLabel: chosen.labelEs ?? null };
}

/**
 * Tasa una línea del carrito con `resolveItemPrices`/`resolvePortionPrices`/
 * `resolveSimplePrice` (packages/shared/pricing.ts, puras, sin reimplementar
 * la lógica acá). El precio que manda el cliente en el body NO se lee acá —
 * solo itemId/sizeId/quantity.
 */
export function buildOrderLine(input: OrderItemInput, ctx: PricingContext): OrderLine {
  const itemRow = ctx.itemById.get(input.itemId);
  if (!itemRow) throw badRequest(`itemId ${input.itemId} no existe, no está activo o no se vende en este canal`);
  const categoryRow = ctx.categoryById.get(itemRow.category_id);
  if (!categoryRow) throw notFound('Categoría del ítem no encontrada');
  const category = mapCategory(categoryRow);

  const { unitPrice, sizeLabel } = category.hasSizes
    ? priceSizedLine(input, ctx, itemRow, category)
    : priceUnsizedLine(input, ctx, itemRow);

  return {
    itemId: input.itemId,
    nameEs: itemRow.name_es,
    nameEn: itemRow.name_en,
    sizeLabel,
    unitPrice,
    quantity: input.quantity,
  };
}

async function resolveOrderLines(
  db: D1Database,
  inputs: OrderItemInput[],
): Promise<{ lines: OrderLine[]; subtotal: number }> {
  const ctx = await loadPricingContext(db, inputs);
  const lines = inputs.map((input) => buildOrderLine(input, ctx));
  const subtotal = lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0);
  return { lines, subtotal: Math.round(subtotal * 100) / 100 };
}

/** Anti-N+1: todos los `order_items` de varios pedidos en una sola query, agrupados por order_id. */
export async function orderItemsByOrder(db: D1Database, orderIds: number[]): Promise<Map<number, OrderItem[]>> {
  const map = new Map<number, OrderItem[]>();
  if (orderIds.length === 0) return map;
  const { results } = await db
    .prepare(`SELECT * FROM order_items WHERE order_id IN (${orderIds.map(() => '?').join(',')}) ORDER BY id ASC`)
    .bind(...orderIds)
    .all<OrderItemRow>();
  for (const row of results) {
    const item = mapOrderItem(row);
    map.set(item.orderId, [...(map.get(item.orderId) ?? []), item]);
  }
  return map;
}

async function currentOrderStatus(db: D1Database, id: number): Promise<OrderStatus | undefined> {
  const row = await db.prepare('SELECT status FROM orders WHERE id = ?').bind(id).first<{ status: OrderStatus }>();
  return row?.status;
}

// Listado para el CMS (admin/owner), paginado y filtrable por status.
ordersRoutes.get('/', requireAuth, requireRole('owner', 'admin'), async (c) => {
  const status = c.req.query('status');
  if (status !== undefined && !ORDER_STATUSES.includes(status as OrderStatus)) {
    throw badRequest(`status inválido: debe ser uno de ${ORDER_STATUSES.join(', ')}`);
  }
  const page = Math.max(1, parsePositiveInt(c.req.query('page'), 1));
  const pageSize = Math.min(100, Math.max(1, parsePositiveInt(c.req.query('pageSize'), PAGE_SIZE_DEFAULT)));

  const where = status ? 'WHERE orders.status = ?' : '';
  const params = status ? [status] : [];

  const countRow = await c.env.DB.prepare(`SELECT COUNT(*) as total FROM orders ${where}`)
    .bind(...params)
    .first<{ total: number }>();
  // LEFT JOIN (no INNER): si un cliente llegara a borrarse, el pedido no
  // debe desaparecer del listado del CMS, solo perder el nombre/teléfono.
  const { results } = await c.env.DB.prepare(
    `SELECT orders.*, customers.name AS customer_name, customers.phone AS customer_phone
     FROM orders
     LEFT JOIN customers ON customers.id = orders.customer_id
     ${where}
     ORDER BY orders.created_at DESC LIMIT ? OFFSET ?`,
  )
    .bind(...params, pageSize, (page - 1) * pageSize)
    .all<OrderRow>();

  const itemsByOrder = await orderItemsByOrder(c.env.DB, results.map((r) => r.id));

  const body: PaginatedResult<OrderDto> = {
    items: results.map((r) => ({ ...mapOrder(r), items: itemsByOrder.get(r.id) ?? [] })),
    page,
    pageSize,
    total: countRow?.total ?? 0,
  };
  return c.json(body);
});

/**
 * Confirmar/cancelar (admin/owner). La transición vive DENTRO del UPDATE
 * (WHERE status = 'pending'), no como un SELECT previo: mismo idiom atómico
 * que el guard de "último owner" en routes/users.ts — dos PATCH concurrentes
 * sobre el mismo pedido no pueden acreditar puntos dos veces, porque solo uno
 * de los dos UPDATE puede afectar una fila (el segundo ve status ya
 * cambiado y no entra al bloque de acreditación). El índice único parcial
 * `idx_ledger_order_once` y el UNIQUE(order_id) de raffle_entries son el
 * backstop a nivel DB de este mismo invariante.
 */
ordersRoutes.patch('/:id', requireAuth, requireRole('owner', 'admin'), async (c) => {
  const id = requireIdParam(c);
  const body = await parseBody(c, orderStatusUpdateSchema);
  const actingUser = c.get('user');

  if (body.status === 'cancelled') {
    const updated = await c.env.DB.prepare(
      `UPDATE orders SET status = 'cancelled' WHERE id = ? AND status = 'pending' RETURNING *`,
    )
      .bind(id)
      .first<OrderRow>();
    if (!updated) {
      const status = await currentOrderStatus(c.env.DB, id);
      if (!status) throw notFound('Pedido no encontrado');
      throw conflict(`El pedido ya está en estado '${status}'`);
    }
    return c.json(mapOrder(updated));
  }

  const confirmed = await c.env.DB.prepare(
    `UPDATE orders SET status = 'confirmed', confirmed_at = datetime('now'), confirmed_by = ?
     WHERE id = ? AND status = 'pending' RETURNING *`,
  )
    .bind(actingUser.id, id)
    .first<OrderRow>();
  if (!confirmed) {
    const status = await currentOrderStatus(c.env.DB, id);
    if (!status) throw notFound('Pedido no encontrado');
    throw conflict(`El pedido ya está en estado '${status}'`);
  }

  const finalRow = await c.env.DB.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<OrderRow>();
  return c.json(mapOrder(finalRow!));
});

/**
 * Edición de ítems (admin/owner) — reemplaza TODO el set de `order_items` de
 * un pedido, para el caso de un cliente que cambió lo que quería por WhatsApp
 * antes de que el dueño lo confirme. Precio SIEMPRE recalculado server-side
 * con `resolveOrderLines` (misma función que usa `POST /`), nunca se lee del
 * body. Solo pedidos `source = 'storefront'`: un pedido de canje de premio
 * está atado a los puntos ya gastados, mezclarlo con ítems de catálogo
 * rompería esa relación.
 *
 * Todo el reemplazo (UPDATE de subtotal + DELETE + INSERTs) va en un solo
 * `.batch()` con el guard `WHERE status = 'pending' AND source = 'storefront'`
 * repetido en cada statement (el UPDATE lo lleva en su propio WHERE, el
 * DELETE/INSERT lo llevan como `WHERE EXISTS (...)`) — así no hay ventana de
 * carrera con un `PATCH /:id` concurrente (Confirmar/Cancelar) entre medio:
 * o se aplican los cuatro juntos, o ninguno. A diferencia de `POST /`, acá el
 * `id` del pedido ya se conoce (viene de la URL), así que los INSERT bindean
 * `id` directamente en vez de resolverlo con un SELECT anidado.
 *
 * Efecto secundario esperado: como es DELETE+INSERT completo, todo
 * `order_items.id` se regenera en cada guardado, incluidas las líneas que el
 * dueño no tocó — no hay ninguna FK que apunte a `order_items.id`, así que es
 * seguro.
 */
ordersRoutes.put('/:id/items', requireAuth, requireRole('owner', 'admin'), async (c) => {
  const id = requireIdParam(c);
  const body = await parseBody(c, updateOrderItemsSchema);

  const { lines, subtotal } = await resolveOrderLines(c.env.DB, body.items);
  const guard = `status = 'pending' AND source = 'storefront'`;

  const results = await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE orders SET subtotal = ? WHERE id = ? AND ${guard} RETURNING *`).bind(subtotal, id),
    c.env.DB.prepare(
      `DELETE FROM order_items WHERE order_id = ? AND EXISTS (SELECT 1 FROM orders WHERE id = ? AND ${guard})`,
    ).bind(id, id),
    ...lines.map((line) =>
      c.env.DB.prepare(
        `INSERT INTO order_items (order_id, item_id, name_es, name_en, size_label, unit_price, quantity)
         SELECT ?, ?, ?, ?, ?, ?, ? WHERE EXISTS (SELECT 1 FROM orders WHERE id = ? AND ${guard})`,
      ).bind(id, line.itemId, line.nameEs, line.nameEn, line.sizeLabel, line.unitPrice, line.quantity, id),
    ),
  ]);

  const updatedOrder = results[0]?.results[0] as OrderRow | undefined;
  if (!updatedOrder) {
    // Este SELECT corre DESPUÉS del batch, así que en teoría lee un estado más
    // nuevo que el que vio el guard — pero es seguro: `source` es inmutable
    // una vez creado el pedido (ningún endpoint la cambia) y `status` solo
    // transiciona una vez de forma terminal (pending→confirmed/cancelled,
    // nunca vuelve atrás, mismo invariante del comentario de PATCH /:id más
    // arriba). Por eso el orden de los checks importa: se descarta `source`
    // primero porque esa lectura nunca queda "stale".
    const current = await c.env.DB.prepare('SELECT status, source FROM orders WHERE id = ?')
      .bind(id)
      .first<Pick<OrderRow, 'status' | 'source'>>();
    if (!current) throw notFound('Pedido no encontrado');
    if (current.source !== 'storefront') throw badRequest('Los pedidos de canje de premio no admiten edición de ítems');
    throw conflict(`El pedido ya está en estado '${current.status}'`);
  }

  const { results: itemRows } = await c.env.DB.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC')
    .bind(id)
    .all<OrderItemRow>();

  const dto: OrderDto = { ...mapOrder(updatedOrder), items: itemRows.map(mapOrderItem) };
  return c.json(dto);
});
