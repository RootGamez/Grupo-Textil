import { Hono } from 'hono';
import {
  variantLabel,
  type InventoryMovementRow,
  type PaginatedResult,
  type StockRow,
} from '@fa/shared';
import type { AppEnv } from '../env';
import { PRODUCT_CONFIG } from '../db/catalog-config';
import { coverKeysByItem } from '../db/covers';
import { mapMovement, type MovementRow } from '../db/rows';
import { scopeLocationId } from '../lib/access';
import { optionalIdQuery, parsePagination } from '../lib/params';
import { requireAuth } from '../middleware/auth';
import { inventoryWriteRoutes } from './inventory-writes';

/**
 * Inventario. Lectura: cualquier usuario logueado (el vendedor solo ve su puesto).
 * Escritura (producción, traslados, ajustes, devoluciones): solo admin/owner, en
 * inventory-writes.ts. NUNCA se escribe `inventory_levels`: lo mantiene el trigger.
 */
export const inventoryRoutes = new Hono<AppEnv>();
inventoryRoutes.use('*', requireAuth);

interface StockQueryRow {
  variant_id: number;
  product_id: number;
  product_name: string;
  size: string;
  color: string;
  sku: string | null;
  location_id: number | null;
  quantity: number | null;
}

/** Matriz variante × puesto (cantidad ausente = 0). Un vendedor solo recibe su puesto. */
inventoryRoutes.get('/stock', async (c) => {
  const locationId = scopeLocationId(c.get('user'), optionalIdQuery(c, 'locationId'));
  const { results } = await c.env.DB.prepare(
    `SELECT v.id AS variant_id, v.product_id, p.name AS product_name, v.size, v.color, v.sku,
            l.location_id, l.quantity
       FROM product_variants v
       JOIN products p ON p.id = v.product_id
       LEFT JOIN inventory_levels l ON l.variant_id = v.id ${locationId === undefined ? '' : 'AND l.location_id = ?'}
      WHERE v.is_active = 1 OR COALESCE(l.quantity, 0) != 0
      ORDER BY p.name ASC, v.display_order ASC, v.id ASC`,
  )
    .bind(...(locationId === undefined ? [] : [locationId]))
    .all<StockQueryRow>();

  const covers = await coverKeysByItem(c.env.DB, PRODUCT_CONFIG, [...new Set(results.map((r) => r.product_id))]);
  const byVariant = new Map<number, StockRow>();
  for (const row of results) {
    const stock = byVariant.get(row.variant_id) ?? {
      variantId: row.variant_id,
      productId: row.product_id,
      productName: row.product_name,
      variantLabel: variantLabel(row),
      size: row.size,
      color: row.color,
      sku: row.sku,
      coverImageKey: covers.get(row.product_id) ?? null,
      byLocation: {},
      total: 0,
    };
    if (row.location_id !== null) {
      stock.byLocation[row.location_id] = row.quantity ?? 0;
      stock.total += row.quantity ?? 0;
    }
    byVariant.set(row.variant_id, stock);
  }
  return c.json<StockRow[]>([...byVariant.values()]);
});

type MovementJoinRow = MovementRow & {
  product_name: string;
  size: string;
  color: string;
  location_name: string;
  user_name: string | null;
};

/** Libro mayor (más reciente primero), filtrable por producto, variante y puesto. */
inventoryRoutes.get('/movements', async (c) => {
  const locationId = scopeLocationId(c.get('user'), optionalIdQuery(c, 'locationId'));
  const variantId = optionalIdQuery(c, 'variantId');
  const productId = optionalIdQuery(c, 'productId');
  const { page, pageSize } = parsePagination(c, 50);

  const conditions: string[] = [];
  const binds: number[] = [];
  if (locationId !== undefined) {
    conditions.push('m.location_id = ?');
    binds.push(locationId);
  }
  if (variantId !== undefined) {
    conditions.push('m.variant_id = ?');
    binds.push(variantId);
  }
  if (productId !== undefined) {
    conditions.push('m.variant_id IN (SELECT id FROM product_variants WHERE product_id = ?)');
    binds.push(productId);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const total = await c.env.DB.prepare(`SELECT COUNT(*) AS total FROM inventory_movements m ${where}`)
    .bind(...binds)
    .first<{ total: number }>();
  const { results } = await c.env.DB.prepare(
    `SELECT m.*, p.name AS product_name, v.size, v.color, l.name AS location_name, u.name AS user_name
       FROM inventory_movements m
       JOIN product_variants v ON v.id = m.variant_id
       JOIN products p ON p.id = v.product_id
       JOIN locations l ON l.id = m.location_id
       LEFT JOIN users u ON u.id = m.user_id
       ${where}
      ORDER BY m.created_at DESC, m.id DESC LIMIT ? OFFSET ?`,
  )
    .bind(...binds, pageSize, (page - 1) * pageSize)
    .all<MovementJoinRow>();

  const body: PaginatedResult<InventoryMovementRow> = {
    items: results.map((row) => ({
      ...mapMovement(row),
      productName: row.product_name,
      variantLabel: variantLabel(row),
      locationName: row.location_name,
      userName: row.user_name,
    })),
    page,
    pageSize,
    total: total?.total ?? 0,
  };
  return c.json(body);
});

inventoryRoutes.route('/', inventoryWriteRoutes);
