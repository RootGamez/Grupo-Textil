/** Lecturas compartidas del catálogo: escalas, media, variantes, opciones y fichas completas. */
import {
  compareSizes,
  sortTiers,
  type CategoryKind,
  type PriceTier,
  type ProductDetail,
  type ServiceDetail,
  type ServiceOption,
  type ServiceOptionGroup,
} from '@fa/shared';
import { badRequest } from '../lib/http-error';
import { PRODUCT_CONFIG, SERVICE_CONFIG, type ItemConfig } from './catalog-config';
import { selectIn } from './in-query';
import {
  mapOption,
  mapOptionGroup,
  mapProduct,
  mapProductMedia,
  mapService,
  mapServiceMedia,
  mapVariant,
  type CatalogItemRow,
  type CategoryRow,
  type MediaRow,
  type OptionGroupRow,
  type OptionRow,
  type TierRow,
  type VariantRow,
} from './rows';

export type ItemLookup = { id: number } | { slug: string };

/** Escalas por ítem, ordenadas por cantidad mínima. Ítems sin escalas no aparecen en el mapa. */
export async function loadTiers(
  db: D1Database,
  config: ItemConfig,
  itemIds: readonly number[],
): Promise<Map<number, PriceTier[]>> {
  const rows = await selectIn<TierRow>(
    db,
    (placeholders) =>
      `SELECT ${config.fk} AS item_id, min_qty, unit_price_cents
         FROM ${config.tierTable} WHERE ${config.fk} IN (${placeholders})`,
    itemIds,
  );
  const byItem = new Map<number, PriceTier[]>();
  for (const row of rows) {
    const list = byItem.get(row.item_id) ?? [];
    byItem.set(row.item_id, [...list, { minQty: row.min_qty, unitPriceCents: row.unit_price_cents }]);
  }
  for (const [itemId, tiers] of byItem) byItem.set(itemId, sortTiers(tiers));
  return byItem;
}

export async function loadMedia(db: D1Database, config: ItemConfig, itemId: number): Promise<MediaRow[]> {
  const { results } = await db
    .prepare(
      `SELECT id, ${config.fk} AS item_id, type, r2_key, display_order, created_at
         FROM ${config.mediaTable} WHERE ${config.fk} = ? ORDER BY display_order ASC, id ASC`,
    )
    .bind(itemId)
    .all<MediaRow>();
  return results;
}

/** Variantes de un producto en orden de talla (compareSizes) y luego color. */
export async function loadVariants(db: D1Database, productId: number, onlyActive: boolean) {
  const { results } = await db
    .prepare(
      `SELECT * FROM product_variants WHERE product_id = ? ${onlyActive ? 'AND is_active = 1' : ''}
        ORDER BY display_order ASC, id ASC`,
    )
    .bind(productId)
    .all<VariantRow>();
  return results
    .map(mapVariant)
    .sort((a, b) => compareSizes(a.size, b.size) || a.color.localeCompare(b.color, 'es') || a.id - b.id);
}

/** Grupos de opciones con sus opciones, por servicio (2 queries, sin N+1). */
export async function loadOptionGroups(
  db: D1Database,
  serviceIds: readonly number[],
  onlyActive: boolean,
): Promise<Map<number, ServiceOptionGroup[]>> {
  const byService = new Map<number, ServiceOptionGroup[]>();
  const groups = await selectIn<OptionGroupRow>(
    db,
    (ph) => `SELECT * FROM service_option_groups WHERE service_id IN (${ph}) ORDER BY display_order ASC, id ASC`,
    serviceIds,
  );
  const options = await selectIn<OptionRow>(
    db,
    (ph) =>
      `SELECT o.* FROM service_options o
         JOIN service_option_groups g ON g.id = o.group_id
        WHERE g.service_id IN (${ph}) ${onlyActive ? 'AND o.is_active = 1' : ''}
        ORDER BY o.display_order ASC, o.id ASC`,
    serviceIds,
  );
  const optionsByGroup = new Map<number, ServiceOption[]>();
  for (const row of options) {
    optionsByGroup.set(row.group_id, [...(optionsByGroup.get(row.group_id) ?? []), mapOption(row)]);
  }
  for (const group of groups) {
    const list = byService.get(group.service_id) ?? [];
    byService.set(group.service_id, [...list, mapOptionGroup(group, optionsByGroup.get(group.id) ?? [])]);
  }
  return byService;
}

async function findItemRow(
  db: D1Database,
  config: ItemConfig,
  lookup: ItemLookup,
  publicView: boolean,
): Promise<{ item: CatalogItemRow; category: CategoryRow } | null> {
  const [column, value] = 'id' in lookup ? ['id', lookup.id] : ['slug', lookup.slug];
  const visible = publicView ? 'AND i.is_active = 1 AND c.is_active = 1' : '';
  const row = await db
    .prepare(
      `SELECT i.*, c.id AS c_id, c.kind AS c_kind, c.slug AS c_slug, c.name AS c_name
         FROM ${config.table} i JOIN categories c ON c.id = i.category_id
        WHERE i.${column} = ? ${visible}`,
    )
    .bind(value)
    .first<CatalogItemRow & { c_id: number; c_kind: CategoryKind; c_slug: string; c_name: string }>();
  if (!row) return null;
  const category = { id: row.c_id, kind: row.c_kind, slug: row.c_slug, name: row.c_name } as CategoryRow;
  return { item: row, category };
}

const brief = (category: CategoryRow) => ({ id: category.id, slug: category.slug, name: category.name });

/**
 * Ficha completa de un producto. `publicView` = la de la web: solo activo, con
 * variantes activas y `tiers: []` si showPriceOnWeb es false. El CMS la pide sin él.
 */
export async function loadProductDetail(
  db: D1Database,
  lookup: ItemLookup,
  publicView = false,
): Promise<ProductDetail | null> {
  const found = await findItemRow(db, PRODUCT_CONFIG, lookup, publicView);
  if (!found) return null;
  const product = mapProduct(found.item);
  const [variants, tiers, media] = await Promise.all([
    loadVariants(db, product.id, publicView),
    loadTiers(db, PRODUCT_CONFIG, [product.id]),
    loadMedia(db, PRODUCT_CONFIG, product.id),
  ]);
  const hideTiers = publicView && !product.showPriceOnWeb;
  return {
    ...product,
    category: brief(found.category),
    variants,
    tiers: hideTiers ? [] : (tiers.get(product.id) ?? []),
    media: media.map(mapProductMedia),
  };
}

export async function loadServiceDetail(
  db: D1Database,
  lookup: ItemLookup,
  publicView = false,
): Promise<ServiceDetail | null> {
  const found = await findItemRow(db, SERVICE_CONFIG, lookup, publicView);
  if (!found) return null;
  const service = mapService(found.item);
  const [tiers, groups, media] = await Promise.all([
    loadTiers(db, SERVICE_CONFIG, [service.id]),
    loadOptionGroups(db, [service.id], publicView),
    loadMedia(db, SERVICE_CONFIG, service.id),
  ]);
  const hideTiers = publicView && !service.showPriceOnWeb;
  return {
    ...service,
    category: brief(found.category),
    tiers: hideTiers ? [] : (tiers.get(service.id) ?? []),
    // Sin precio en la web tampoco se publican los recargos de las opciones.
    optionGroups: (groups.get(service.id) ?? []).map((group) =>
      hideTiers ? { ...group, options: group.options.map((option) => ({ ...option, surchargeCents: 0 })) } : group,
    ),
    media: media.map(mapServiceMedia),
  };
}

/** La categoría existe y es del tipo esperado (product|service), o 400. */
export async function requireCategoryOfKind(
  db: D1Database,
  categoryId: number,
  kind: CategoryKind,
): Promise<CategoryRow> {
  const row = await db.prepare('SELECT * FROM categories WHERE id = ?').bind(categoryId).first<CategoryRow>();
  if (!row) throw badRequest('La categoría no existe');
  if (row.kind !== kind) {
    throw badRequest(`La categoría debe ser de ${kind === 'product' ? 'productos' : 'servicios'}`);
  }
  return row;
}
