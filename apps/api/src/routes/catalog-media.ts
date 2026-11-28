/**
 * Media (imágenes/videos en R2) de productos y servicios. Se sube a
 * `POST /{products|services}/:id/media` y se reordena/borra en
 * `/{product-media|service-media}/:id`. Las claves viven bajo prefijos públicos
 * (products/, services/) para que GET /media/* las sirva.
 */
import { Hono } from 'hono';
import { mediaOrderSchema, type ProductMedia, type ServiceMedia } from '@fa/shared';
import type { AppEnv } from '../env';
import type { ItemConfig } from '../db/catalog-config';
import { PRODUCT_CONFIG, SERVICE_CONFIG } from '../db/catalog-config';
import { mapProductMedia, mapServiceMedia, type MediaRow } from '../db/rows';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { deleted } from '../lib/delete-outcome';
import { notFound } from '../lib/http-error';
import { deleteMediaObjects, uploadMedia } from '../lib/media-upload';
import { requireIdParam } from '../lib/params';
import { buildPatch } from '../lib/sql-update';
import { parseBody } from '../lib/validate';

type MediaMapper = (row: MediaRow) => ProductMedia | ServiceMedia;

const MEDIA_COLUMNS = (config: ItemConfig): string =>
  `id, ${config.fk} AS item_id, type, r2_key, display_order, created_at`;

function guarded(): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();
  routes.use('*', requireAuth, requireAdmin);
  return routes;
}

/** POST /:id/media (multipart, campo `file`). La nueva media va al final del orden. */
function attachRoutes(config: ItemConfig, map: MediaMapper): Hono<AppEnv> {
  const routes = guarded();
  routes.post('/:id/media', async (c) => {
    const itemId = requireIdParam(c);
    const db = c.env.DB;
    const item = await db.prepare(`SELECT id FROM ${config.table} WHERE id = ?`).bind(itemId).first();
    if (!item) throw notFound(`${config.label} no encontrado`);

    const { key, type } = await uploadMedia(c, config.mediaPrefix, itemId);
    const row = await db
      .prepare(
        `INSERT INTO ${config.mediaTable} (${config.fk}, type, r2_key, display_order)
         VALUES (?, ?, ?, (SELECT COALESCE(MAX(display_order), -1) + 1 FROM ${config.mediaTable} WHERE ${config.fk} = ?))
         RETURNING ${MEDIA_COLUMNS(config)}`,
      )
      .bind(itemId, type, key, itemId)
      .first<MediaRow>();
    return c.json(map(row!), 201);
  });
  return routes;
}

/** PATCH /:id (displayOrder) y DELETE /:id (fila D1 primero, objeto R2 después). */
function manageRoutes(config: ItemConfig, map: MediaMapper): Hono<AppEnv> {
  const routes = guarded();
  routes.patch('/:id', async (c) => {
    const { displayOrder } = await parseBody(c, mediaOrderSchema);
    const row = await buildPatch(c.env.DB, config.mediaTable, requireIdParam(c), { display_order: displayOrder })
      .first<MediaRow & Record<string, unknown>>();
    if (!row) throw notFound('Media no encontrada');
    const item = row[config.fk] as number;
    return c.json(map({ ...row, item_id: item }));
  });

  routes.delete('/:id', async (c) => {
    const id = requireIdParam(c);
    const media = await c.env.DB.prepare(`SELECT r2_key FROM ${config.mediaTable} WHERE id = ?`)
      .bind(id)
      .first<{ r2_key: string }>();
    if (!media) throw notFound('Media no encontrada');
    // Primero la fila: si el borrado en R2 falla queda un objeto huérfano (inofensivo),
    // nunca una fila apuntando a un archivo inexistente (imagen rota en el catálogo).
    await c.env.DB.prepare(`DELETE FROM ${config.mediaTable} WHERE id = ?`).bind(id).run();
    await deleteMediaObjects(c, [media.r2_key]);
    return deleted(c);
  });
  return routes;
}

export const productMediaAttachRoutes = attachRoutes(PRODUCT_CONFIG, mapProductMedia);
export const productMediaRoutes = manageRoutes(PRODUCT_CONFIG, mapProductMedia);
export const serviceMediaAttachRoutes = attachRoutes(SERVICE_CONFIG, mapServiceMedia);
export const serviceMediaRoutes = manageRoutes(SERVICE_CONFIG, mapServiceMedia);
