import { Hono } from 'hono';
import {
  CATEGORY_KINDS,
  CATEGORY_MEDIA_KEY_PREFIX,
  categorySchema,
  categoryUpdateSchema,
  type Category,
} from '@fa/shared';
import type { AppEnv } from '../env';
import { mapCategory, type CategoryRow } from '../db/rows';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { deleted } from '../lib/delete-outcome';
import { conflict, notFound } from '../lib/http-error';
import { deleteMediaObjects, uploadMedia } from '../lib/media-upload';
import { optionalEnumQuery, requireIdParam } from '../lib/params';
import { assertSlugFree, resolveCreateSlug } from '../lib/slug';
import { buildPatch } from '../lib/sql-update';
import { parseBody } from '../lib/validate';

/** Categoría + cuántos productos/servicios tiene (no se borra si > 0). */
export type CategoryWithCount = Category & { itemCount: number };

export const categoryRoutes = new Hono<AppEnv>();
categoryRoutes.use('*', requireAuth, requireAdmin);

const COUNT_SQL = `SELECT c.*, CASE c.kind
    WHEN 'product' THEN (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id)
    ELSE (SELECT COUNT(*) FROM services s WHERE s.category_id = c.id) END AS item_count
  FROM categories c`;

type CategoryCountRow = CategoryRow & { item_count: number };
const withCount = (row: CategoryCountRow): CategoryWithCount => ({ ...mapCategory(row), itemCount: row.item_count });

async function loadCategory(db: D1Database, id: number): Promise<CategoryWithCount> {
  const row = await db.prepare(`${COUNT_SQL} WHERE c.id = ?`).bind(id).first<CategoryCountRow>();
  if (!row) throw notFound('Categoría no encontrada');
  return withCount(row);
}

categoryRoutes.get('/', async (c) => {
  const kind = optionalEnumQuery(c, 'kind', CATEGORY_KINDS);
  const { results } = await c.env.DB.prepare(
    `${COUNT_SQL} ${kind ? 'WHERE c.kind = ?' : ''} ORDER BY c.kind ASC, c.display_order ASC, c.name ASC`,
  )
    .bind(...(kind ? [kind] : []))
    .all<CategoryCountRow>();
  return c.json<CategoryWithCount[]>(results.map(withCount));
});

categoryRoutes.post('/', async (c) => {
  const body = await parseBody(c, categorySchema);
  const slug = await resolveCreateSlug(c.env.DB, 'categories', body.slug, body.name);
  const row = await c.env.DB.prepare(
    `INSERT INTO categories (kind, slug, name, description, display_order, is_active)
     VALUES (?, ?, ?, ?, ?, ?) RETURNING id`,
  )
    .bind(body.kind, slug, body.name, body.description, body.displayOrder, Number(body.isActive))
    .first<{ id: number }>();
  return c.json(await loadCategory(c.env.DB, row!.id), 201);
});

categoryRoutes.patch('/:id', async (c) => {
  const id = requireIdParam(c);
  const body = await parseBody(c, categoryUpdateSchema);
  await loadCategory(c.env.DB, id);
  if (body.slug !== undefined) await assertSlugFree(c.env.DB, 'categories', body.slug, id);
  await buildPatch(c.env.DB, 'categories', id, {
    slug: body.slug,
    name: body.name,
    description: body.description,
    display_order: body.displayOrder,
    is_active: body.isActive,
  }).run();
  return c.json(await loadCategory(c.env.DB, id));
});

categoryRoutes.delete('/:id', async (c) => {
  const id = requireIdParam(c);
  const category = await loadCategory(c.env.DB, id);
  if (category.itemCount > 0) {
    throw conflict('La categoría tiene ítems: muévelos a otra categoría o desactívala');
  }
  await c.env.DB.prepare('DELETE FROM categories WHERE id = ?').bind(id).run();
  await deleteMediaObjects(c, category.bannerImageKey ? [category.bannerImageKey] : []);
  return deleted(c);
});

/** Banner de la categoría (una sola imagen): reemplaza el anterior y borra su objeto de R2. */
categoryRoutes.post('/:id/banner', async (c) => {
  const id = requireIdParam(c);
  const previous = await loadCategory(c.env.DB, id);
  const { key } = await uploadMedia(c, CATEGORY_MEDIA_KEY_PREFIX, id);
  await c.env.DB.prepare('UPDATE categories SET banner_image_key = ? WHERE id = ?').bind(key, id).run();
  await deleteMediaObjects(c, previous.bannerImageKey ? [previous.bannerImageKey] : []);
  return c.json(await loadCategory(c.env.DB, id), 201);
});

categoryRoutes.delete('/:id/banner', async (c) => {
  const id = requireIdParam(c);
  const previous = await loadCategory(c.env.DB, id);
  await c.env.DB.prepare('UPDATE categories SET banner_image_key = NULL WHERE id = ?').bind(id).run();
  await deleteMediaObjects(c, previous.bannerImageKey ? [previous.bannerImageKey] : []);
  return deleted(c);
});
