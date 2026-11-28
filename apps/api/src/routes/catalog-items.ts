/**
 * CRUD compartido de productos y servicios (escalas, categoría del tipo
 * correcto, slug, baja lógica). Cada router (products.ts, services.ts) lo
 * instancia con su `ItemConfig` y agrega lo propio (variantes, opciones).
 */
import { Hono, type Context } from 'hono';
import type { z } from 'zod';
import {
  priceTiersSchema,
  type PaginatedResult,
  type PriceTier,
  type ProductCard,
  type ProductInput,
  type ProductUpdateInput,
} from '@fa/shared';
import type { AppEnv } from '../env';
import type { ItemConfig } from '../db/catalog-config';
import { coverKeysByItem } from '../db/covers';
import { loadTiers, requireCategoryOfKind } from '../db/catalog-queries';
import { mapProduct, type CatalogItemRow } from '../db/rows';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { cardPrices } from '../lib/catalog-cards';
import { deactivated, deleted } from '../lib/delete-outcome';
import { hasHistory } from '../lib/history';
import { notFound } from '../lib/http-error';
import { likePattern, optionalEnumQuery, optionalIdQuery, parsePagination, requireIdParam } from '../lib/params';
import { deleteMediaObjects } from '../lib/media-upload';
import { assertSlugFree, resolveCreateSlug } from '../lib/slug';
import { buildPatch } from '../lib/sql-update';
import { parseBody } from '../lib/validate';

/** Alta: servicio y producto comparten forma; `variants` solo aplica a productos. */
export type ItemCreateBody = ProductInput;

export interface ItemRoutesOptions<Detail> {
  config: ItemConfig;
  createSchema: z.ZodType<ItemCreateBody>;
  updateSchema: z.ZodType<ProductUpdateInput>;
  loadDetail: (db: D1Database, id: number) => Promise<Detail | null>;
  /** Sentencias adicionales del alta (variantes), dentro del mismo batch. `slug` ya resuelto. */
  extraCreateStatements?: (db: D1Database, body: ItemCreateBody, slug: string) => D1PreparedStatement[];
  /** `SELECT EXISTS(...) AS has_history` con TODOS sus `?` = id del ítem: ¿tiene ventas/pedidos/movimientos? */
  historySql: string;
}

const ACTIVE_FILTER = ['1', '0'] as const;
const LIST_PAGE_SIZE = 50;

/** Inserta escalas por id (item existente) o por slug (item recién insertado en el mismo batch). */
function tierStatements(
  db: D1Database,
  config: ItemConfig,
  target: { id: number } | { slug: string },
  tiers: readonly PriceTier[],
): D1PreparedStatement[] {
  return tiers.map((tier) =>
    'id' in target
      ? db
          .prepare(`INSERT INTO ${config.tierTable} (${config.fk}, min_qty, unit_price_cents) VALUES (?, ?, ?)`)
          .bind(target.id, tier.minQty, tier.unitPriceCents)
      : db
          .prepare(
            `INSERT INTO ${config.tierTable} (${config.fk}, min_qty, unit_price_cents)
             SELECT id, ?, ? FROM ${config.table} WHERE slug = ?`,
          )
          .bind(tier.minQty, tier.unitPriceCents, target.slug),
  );
}

function listFilters(c: Context<AppEnv>): { where: string; binds: unknown[] } {
  const conditions: string[] = [];
  const binds: unknown[] = [];
  const categoryId = optionalIdQuery(c, 'categoryId');
  if (categoryId !== undefined) {
    conditions.push('category_id = ?');
    binds.push(categoryId);
  }
  const active = optionalEnumQuery(c, 'active', ACTIVE_FILTER);
  if (active !== undefined) {
    conditions.push('is_active = ?');
    binds.push(Number(active));
  }
  const search = likePattern(c.req.query('search'));
  if (search) {
    conditions.push("name LIKE ? ESCAPE '\\'");
    binds.push(search);
  }
  return { where: conditions.length ? `WHERE ${conditions.join(' AND ')}` : '', binds };
}

async function listItems(c: Context<AppEnv>, config: ItemConfig): Promise<Response> {
  const { page, pageSize } = parsePagination(c, LIST_PAGE_SIZE);
  const { where, binds } = listFilters(c);
  const total = await c.env.DB.prepare(`SELECT COUNT(*) AS total FROM ${config.table} ${where}`)
    .bind(...binds)
    .first<{ total: number }>();
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM ${config.table} ${where} ORDER BY display_order ASC, name ASC, id ASC LIMIT ? OFFSET ?`,
  )
    .bind(...binds, pageSize, (page - 1) * pageSize)
    .all<CatalogItemRow>();

  const ids = results.map((row) => row.id);
  const [covers, tiers] = await Promise.all([
    coverKeysByItem(c.env.DB, config, ids),
    loadTiers(c.env.DB, config, ids),
  ]);
  const items: ProductCard[] = results.map((row) => {
    const itemTiers = tiers.get(row.id) ?? [];
    return { ...mapProduct(row), coverImageKey: covers.get(row.id) ?? null, tiers: itemTiers, ...cardPrices(itemTiers) };
  });
  const body: PaginatedResult<ProductCard> = { items, page, pageSize, total: total?.total ?? 0 };
  return c.json(body);
}

type DetailLoader<Detail> = (db: D1Database, id: number) => Promise<Detail | null>;

/** Ficha por id o 404 con el nombre del tipo ("Producto no encontrado"). */
function detailOrThrow<Detail>(options: ItemRoutesOptions<Detail>) {
  return async (db: D1Database, id: number): Promise<Detail> => {
    const detail = await (options.loadDetail as DetailLoader<Detail>)(db, id);
    if (!detail) throw notFound(`${options.config.label} no encontrado`);
    return detail;
  };
}

async function createItem<Detail>(c: Context<AppEnv>, options: ItemRoutesOptions<Detail>): Promise<Response> {
  const { config } = options;
  const body = await parseBody(c, options.createSchema);
  const db = c.env.DB;
  await requireCategoryOfKind(db, body.categoryId, config.kind);
  const slug = await resolveCreateSlug(db, config.table, body.slug, body.name);

  await db.batch([
    db
      .prepare(
        `INSERT INTO ${config.table}
           (category_id, slug, name, description, is_active, is_featured, show_price_on_web, display_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        body.categoryId,
        slug,
        body.name,
        body.description,
        Number(body.isActive),
        Number(body.isFeatured),
        Number(body.showPriceOnWeb),
        body.displayOrder,
      ),
    ...tierStatements(db, config, { slug }, body.tiers ?? []),
    ...(options.extraCreateStatements?.(db, body, slug) ?? []),
  ]);
  const created = await db.prepare(`SELECT id FROM ${config.table} WHERE slug = ?`).bind(slug).first<{ id: number }>();
  return c.json(await detailOrThrow(options)(db, created!.id), 201);
}

async function patchItem<Detail>(c: Context<AppEnv>, options: ItemRoutesOptions<Detail>): Promise<Response> {
  const { config } = options;
  const id = requireIdParam(c);
  const body = await parseBody(c, options.updateSchema);
  const db = c.env.DB;
  const requireDetail = detailOrThrow(options);
  await requireDetail(db, id);
  if (body.categoryId !== undefined) await requireCategoryOfKind(db, body.categoryId, config.kind);
  if (body.slug !== undefined) await assertSlugFree(db, config.table, body.slug, id);

  await buildPatch(
    db,
    config.table,
    id,
    {
      category_id: body.categoryId,
      slug: body.slug,
      name: body.name,
      description: body.description,
      is_active: body.isActive,
      is_featured: body.isFeatured,
      show_price_on_web: body.showPriceOnWeb,
      display_order: body.displayOrder,
    },
    "updated_at = datetime('now')",
  ).run();
  return c.json(await requireDetail(db, id));
}

async function replaceTiers<Detail>(c: Context<AppEnv>, options: ItemRoutesOptions<Detail>): Promise<Response> {
  const { config } = options;
  const id = requireIdParam(c);
  // `priceTiersSchema` ya aplica tiersError (min_qty 1, sin duplicados, precio no creciente, ≤ 10).
  const tiers = await parseBody(c, priceTiersSchema);
  const db = c.env.DB;
  await detailOrThrow(options)(db, id);
  await db.batch([
    db.prepare(`DELETE FROM ${config.tierTable} WHERE ${config.fk} = ?`).bind(id),
    ...tierStatements(db, config, { id }, tiers),
    db.prepare(`UPDATE ${config.table} SET updated_at = datetime('now') WHERE id = ?`).bind(id),
  ]);
  return c.json((await loadTiers(db, config, [id])).get(id) ?? []);
}

/** Sin historial se borra de verdad (con su media en R2); con historial se desactiva. */
async function removeItem<Detail>(c: Context<AppEnv>, options: ItemRoutesOptions<Detail>): Promise<Response> {
  const { config } = options;
  const id = requireIdParam(c);
  const db = c.env.DB;
  await detailOrThrow(options)(db, id);
  if (await hasHistory(db, options.historySql, id)) {
    await db.prepare(`UPDATE ${config.table} SET is_active = 0, updated_at = datetime('now') WHERE id = ?`).bind(id).run();
    return deactivated(c);
  }
  const { results: media } = await db
    .prepare(`SELECT r2_key FROM ${config.mediaTable} WHERE ${config.fk} = ?`)
    .bind(id)
    .all<{ r2_key: string }>();
  await db.prepare(`DELETE FROM ${config.table} WHERE id = ?`).bind(id).run();
  await deleteMediaObjects(c, media.map((row) => row.r2_key));
  return deleted(c);
}

export function itemCrudRoutes<Detail>(options: ItemRoutesOptions<Detail>): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();
  routes.use('*', requireAuth, requireAdmin);
  routes.get('/', (c) => listItems(c, options.config));
  routes.get('/:id', async (c) => c.json(await detailOrThrow(options)(c.env.DB, requireIdParam(c))));
  routes.post('/', (c) => createItem(c, options));
  routes.patch('/:id', (c) => patchItem(c, options));
  routes.put('/:id/tiers', (c) => replaceTiers(c, options));
  routes.delete('/:id', (c) => removeItem(c, options));
  return routes;
}
