import { Hono } from 'hono';
import {
  adjustmentDelta,
  adjustmentSchema,
  productionSchema,
  returnSchema,
  signedQty,
  transferSchema,
} from '@fa/shared';
import type { AppEnv } from '../env';
import { selectIn } from '../db/in-query';
import { requireActiveLocation } from '../lib/access';
import { badRequest } from '../lib/http-error';
import { requireAdmin } from '../middleware/auth';
import { parseBody } from '../lib/validate';

/** Resultado de una escritura de inventario: cuántos movimientos se insertaron. */
export interface InventoryWriteResponse {
  count: number;
  transferId?: string;
}

/**
 * Escrituras del libro mayor (solo admin/owner). Todo es INSERT en
 * `inventory_movements`; el trigger actualiza `inventory_levels` en la misma
 * transacción del batch. Nunca se escribe `inventory_levels` desde acá.
 */
export const inventoryWriteRoutes = new Hono<AppEnv>();
// Ojo: el use() va por ruta (no '*') porque este router se monta en el mismo
// prefijo que las lecturas, que sí son para el vendedor.
const WRITE_PATHS = ['/production', '/transfers', '/adjustments', '/returns'] as const;
for (const path of WRITE_PATHS) inventoryWriteRoutes.use(path, requireAdmin);

const INSERT_MOVEMENT = `INSERT INTO inventory_movements
  (variant_id, location_id, qty_delta, type, sale_id, transfer_id, note, user_id)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;

interface MovementInput {
  variantId: number;
  locationId: number;
  qtyDelta: number;
  type: 'production' | 'transfer_out' | 'transfer_in' | 'adjustment' | 'return';
  saleId?: number;
  transferId?: string;
  note: string;
  userId: number;
}

const movementStatement = (db: D1Database, m: MovementInput): D1PreparedStatement =>
  db
    .prepare(INSERT_MOVEMENT)
    .bind(m.variantId, m.locationId, m.qtyDelta, m.type, m.saleId ?? null, m.transferId ?? null, m.note, m.userId);

/** Todas las variantes existen (y, si `activeOnly`, están activas), o 400. */
async function assertVariants(db: D1Database, ids: readonly number[], activeOnly: boolean): Promise<void> {
  const rows = await selectIn<{ id: number; is_active: number }>(
    db,
    (ph) => `SELECT id, is_active FROM product_variants WHERE id IN (${ph})`,
    ids,
  );
  const found = new Map(rows.map((row) => [row.id, row.is_active]));
  const missing = ids.find((id) => !found.has(id));
  if (missing !== undefined) throw badRequest(`La variante ${missing} no existe`);
  const inactive = ids.find((id) => activeOnly && !found.get(id));
  if (inactive !== undefined) throw badRequest(`La variante ${inactive} está desactivada`);
}

inventoryWriteRoutes.post('/production', async (c) => {
  const body = await parseBody(c, productionSchema);
  const db = c.env.DB;
  await requireActiveLocation(db, body.locationId);
  await assertVariants(db, body.items.map((item) => item.variantId), true);
  const userId = c.get('user').id;
  await db.batch(
    body.items.map((item) =>
      movementStatement(db, {
        variantId: item.variantId,
        locationId: body.locationId,
        qtyDelta: signedQty('production', item.quantity),
        type: 'production',
        note: body.note,
        userId,
      }),
    ),
  );
  return c.json<InventoryWriteResponse>({ count: body.items.length }, 201);
});

inventoryWriteRoutes.post('/transfers', async (c) => {
  const body = await parseBody(c, transferSchema);
  const db = c.env.DB;
  await Promise.all([requireActiveLocation(db, body.fromLocationId), requireActiveLocation(db, body.toLocationId)]);
  await assertVariants(db, body.items.map((item) => item.variantId), true);
  const transferId = crypto.randomUUID();
  const userId = c.get('user').id;
  await db.batch(
    body.items.flatMap((item) => [
      movementStatement(db, {
        variantId: item.variantId,
        locationId: body.fromLocationId,
        qtyDelta: signedQty('transfer_out', item.quantity),
        type: 'transfer_out',
        transferId,
        note: body.note,
        userId,
      }),
      movementStatement(db, {
        variantId: item.variantId,
        locationId: body.toLocationId,
        qtyDelta: signedQty('transfer_in', item.quantity),
        type: 'transfer_in',
        transferId,
        note: body.note,
        userId,
      }),
    ]),
  );
  return c.json<InventoryWriteResponse>({ count: body.items.length * 2, transferId }, 201);
});

inventoryWriteRoutes.post('/adjustments', async (c) => {
  const body = await parseBody(c, adjustmentSchema);
  const db = c.env.DB;
  await requireActiveLocation(db, body.locationId);
  const ids = body.items.map((item) => item.variantId);
  await assertVariants(db, ids, false);

  const levels = await selectIn<{ variant_id: number; quantity: number }>(
    db,
    (ph) => `SELECT variant_id, quantity FROM inventory_levels WHERE location_id = ? AND variant_id IN (${ph})`,
    ids,
    [body.locationId],
  );
  const system = new Map(levels.map((row) => [row.variant_id, row.quantity]));
  const userId = c.get('user').id;
  const statements = body.items
    .map((item) => ({ item, delta: adjustmentDelta(system.get(item.variantId) ?? 0, item.countedQty) }))
    .filter(({ delta }) => delta !== 0)
    .map(({ item, delta }) =>
      movementStatement(db, {
        variantId: item.variantId,
        locationId: body.locationId,
        qtyDelta: delta,
        type: 'adjustment',
        note: body.note,
        userId,
      }),
    );
  if (statements.length > 0) await db.batch(statements);
  return c.json<InventoryWriteResponse>({ count: statements.length }, 201);
});

inventoryWriteRoutes.post('/returns', async (c) => {
  const body = await parseBody(c, returnSchema);
  const db = c.env.DB;
  await requireActiveLocation(db, body.locationId);
  await assertVariants(db, [body.variantId], false);
  if (body.saleId !== undefined) {
    const sale = await db.prepare('SELECT id FROM sales WHERE id = ?').bind(body.saleId).first();
    if (!sale) throw badRequest('La venta no existe');
  }
  await movementStatement(db, {
    variantId: body.variantId,
    locationId: body.locationId,
    qtyDelta: signedQty('return', body.quantity),
    type: 'return',
    saleId: body.saleId,
    note: body.note,
    userId: c.get('user').id,
  }).run();
  return c.json<InventoryWriteResponse>({ count: 1 }, 201);
});
