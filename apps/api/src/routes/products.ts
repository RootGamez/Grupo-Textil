import { Hono } from 'hono';
import {
  compareSizes,
  productSchema,
  productUpdateSchema,
  variantMatrixSchema,
  variantSchema,
  variantUpdateSchema,
  type ProductVariant,
  type VariantMatrixInput,
} from '@fa/shared';
import type { AppEnv } from '../env';
import { PRODUCT_CONFIG } from '../db/catalog-config';
import { loadProductDetail, loadVariants } from '../db/catalog-queries';
import { mapVariant, type VariantRow } from '../db/rows';
import { requireAdmin, requireAuth } from '../middleware/auth';
import { badRequest, conflict, notFound } from '../lib/http-error';
import { requireIdParam } from '../lib/params';
import { buildPatch } from '../lib/sql-update';
import { parseBody } from '../lib/validate';
import { itemCrudRoutes } from './catalog-items';

const HISTORY_SQL = `SELECT (
    EXISTS (SELECT 1 FROM sale_items si JOIN product_variants v ON v.id = si.variant_id WHERE v.product_id = ?)
    OR EXISTS (SELECT 1 FROM order_items oi JOIN product_variants v ON v.id = oi.variant_id WHERE v.product_id = ?)
    OR EXISTS (SELECT 1 FROM inventory_movements m JOIN product_variants v ON v.id = m.variant_id WHERE v.product_id = ?)
  ) AS has_history`;

/** Combinaciones talla × color de la matriz. [] en ambos ejes = una sola variante "única" ('', ''). */
export function matrixCombinations(matrix: VariantMatrixInput): Array<{ size: string; color: string }> {
  const sizes = matrix.sizes.length > 0 ? [...matrix.sizes].sort(compareSizes) : [''];
  const colors = matrix.colors.length > 0 ? matrix.colors : [''];
  return sizes.flatMap((size) => colors.map((color) => ({ size, color })));
}

/** INSERT OR IGNORE de la matriz: las variantes que ya existen se omiten (UNIQUE product_id,size,color). */
function matrixStatements(db: D1Database, productRef: { id: number } | { slug: string }, matrix: VariantMatrixInput) {
  return matrixCombinations(matrix).map(({ size, color }, index) =>
    'id' in productRef
      ? db
          .prepare('INSERT OR IGNORE INTO product_variants (product_id, size, color, display_order) VALUES (?, ?, ?, ?)')
          .bind(productRef.id, size, color, index)
      : db
          .prepare(
            `INSERT OR IGNORE INTO product_variants (product_id, size, color, display_order)
             SELECT id, ?, ?, ? FROM products WHERE slug = ?`,
          )
          .bind(size, color, index, productRef.slug),
  );
}

/** Productos: CRUD + escalas (catalog-items) y variantes. */
export const productRoutes = itemCrudRoutes({
  config: PRODUCT_CONFIG,
  createSchema: productSchema,
  updateSchema: productUpdateSchema,
  loadDetail: (db, id) => loadProductDetail(db, { id }),
  // Sin `variants` el producto nace con su variante "única" (sin tallas ni colores).
  extraCreateStatements: (db, body, slug) =>
    matrixStatements(db, { slug }, body.variants ?? { sizes: [], colors: [] }),
  historySql: HISTORY_SQL,
});

const requireProduct = async (db: D1Database, id: number): Promise<void> => {
  const row = await db.prepare('SELECT id FROM products WHERE id = ?').bind(id).first();
  if (!row) throw notFound('Producto no encontrado');
};

const isMatrixBody = (raw: unknown): boolean =>
  typeof raw === 'object' && raw !== null && ('sizes' in raw || 'colors' in raw);

// POST /products/:id/variants: una variante (variantSchema) o la matriz talla × color.
productRoutes.post('/:id/variants', async (c) => {
  const productId = requireIdParam(c);
  const db = c.env.DB;
  await requireProduct(db, productId);

  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    throw badRequest('Cuerpo JSON inválido');
  }

  if (isMatrixBody(raw)) {
    const matrix = await parseBody(c, variantMatrixSchema);
    const before = (await loadVariants(db, productId, false)).length;
    await db.batch(matrixStatements(db, { id: productId }, matrix));
    const variants = await loadVariants(db, productId, false);
    return c.json({ created: variants.length - before, variants }, 201);
  }

  const body = await parseBody(c, variantSchema);
  const exists = await db
    .prepare('SELECT id FROM product_variants WHERE product_id = ? AND size = ? AND color = ?')
    .bind(productId, body.size, body.color)
    .first();
  if (exists) throw conflict('Ya existe una variante con esa talla y color');
  const row = await db
    .prepare(
      `INSERT INTO product_variants (product_id, size, color, sku, is_active, display_order)
       VALUES (?, ?, ?, ?, ?, ?) RETURNING *`,
    )
    .bind(productId, body.size, body.color, body.sku, Number(body.isActive), body.displayOrder)
    .first<VariantRow>();
  return c.json<ProductVariant>(mapVariant(row!), 201);
});

productRoutes.get('/:id/variants', async (c) => {
  const productId = requireIdParam(c);
  await requireProduct(c.env.DB, productId);
  return c.json(await loadVariants(c.env.DB, productId, false));
});

/** PATCH /variants/:id: datos, sku o desactivación (las variantes con historial no se borran). */
export const variantRoutes = new Hono<AppEnv>();
variantRoutes.use('*', requireAuth, requireAdmin);

variantRoutes.patch('/:id', async (c) => {
  const id = requireIdParam(c);
  const body = await parseBody(c, variantUpdateSchema);
  const row = await buildPatch(c.env.DB, 'product_variants', id, {
    size: body.size,
    color: body.color,
    sku: body.sku,
    is_active: body.isActive,
    display_order: body.displayOrder,
  })
    .first<VariantRow>();
  if (!row) throw notFound('Variante no encontrada');
  return c.json<ProductVariant>(mapVariant(row));
});
