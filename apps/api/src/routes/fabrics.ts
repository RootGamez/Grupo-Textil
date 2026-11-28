import { Hono } from 'hono';
import { FABRIC_MEDIA_KEY_PREFIX, fabricSchema, fabricUpdateSchema, type Fabric } from '@fa/shared';
import type { AppEnv } from '../env';
import { mapFabric, type FabricRow } from '../db/rows';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { deleted } from '../lib/delete-outcome';
import { notFound } from '../lib/http-error';
import { deleteMediaObjects, uploadMedia } from '../lib/media-upload';
import { requireIdParam } from '../lib/params';
import { buildPatch } from '../lib/sql-update';
import { parseBody } from '../lib/validate';

/** Catálogo de telas (solo exhibición). Sin historial ni stock: el borrado es real. */
export const fabricRoutes = new Hono<AppEnv>();
fabricRoutes.use('*', requireAuth, requireAdmin);

async function loadFabric(db: D1Database, id: number): Promise<FabricRow> {
  const row = await db.prepare('SELECT * FROM fabrics WHERE id = ?').bind(id).first<FabricRow>();
  if (!row) throw notFound('Tela no encontrada');
  return row;
}

fabricRoutes.get('/', async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM fabrics ORDER BY display_order ASC, name ASC').all<FabricRow>();
  return c.json<Fabric[]>(results.map(mapFabric));
});

fabricRoutes.post('/', async (c) => {
  const body = await parseBody(c, fabricSchema);
  const row = await c.env.DB.prepare(
    `INSERT INTO fabrics (name, weight_label, description, display_order, is_active)
     VALUES (?, ?, ?, ?, ?) RETURNING *`,
  )
    .bind(body.name, body.weightLabel, body.description, body.displayOrder, Number(body.isActive))
    .first<FabricRow>();
  return c.json<Fabric>(mapFabric(row!), 201);
});

fabricRoutes.patch('/:id', async (c) => {
  const id = requireIdParam(c);
  const body = await parseBody(c, fabricUpdateSchema);
  await loadFabric(c.env.DB, id);
  const row = await buildPatch(c.env.DB, 'fabrics', id, {
    name: body.name,
    weight_label: body.weightLabel,
    description: body.description,
    display_order: body.displayOrder,
    is_active: body.isActive,
  }).first<FabricRow>();
  return c.json<Fabric>(mapFabric(row!));
});

fabricRoutes.delete('/:id', async (c) => {
  const id = requireIdParam(c);
  const fabric = await loadFabric(c.env.DB, id);
  await c.env.DB.prepare('DELETE FROM fabrics WHERE id = ?').bind(id).run();
  await deleteMediaObjects(c, fabric.image_key ? [fabric.image_key] : []);
  return deleted(c);
});

/** Foto de la tela (una sola): reemplaza la anterior. */
fabricRoutes.post('/:id/image', async (c) => {
  const id = requireIdParam(c);
  const previous = await loadFabric(c.env.DB, id);
  const { key } = await uploadMedia(c, FABRIC_MEDIA_KEY_PREFIX, id);
  const row = await c.env.DB.prepare('UPDATE fabrics SET image_key = ? WHERE id = ? RETURNING *')
    .bind(key, id)
    .first<FabricRow>();
  await deleteMediaObjects(c, previous.image_key ? [previous.image_key] : []);
  return c.json<Fabric>(mapFabric(row!), 201);
});
