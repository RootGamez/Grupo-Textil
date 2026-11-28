import type { CatalogSection, Fabric, ProductCard, PublicCatalog, ServiceCard } from '@fa/shared';
import { cardPrices } from '../lib/catalog-cards';
import { PRODUCT_CONFIG, SERVICE_CONFIG, type ItemConfig } from './catalog-config';
import { loadTiers } from './catalog-queries';
import { coverKeysByItem } from './covers';
import {
  mapCategory,
  mapFabric,
  mapProduct,
  mapService,
  type CatalogItemRow,
  type CategoryRow,
  type FabricRow,
} from './rows';

/** Categorías activas del tipo, con sus ítems activos (ordenados), tal como los ve la web. */
async function loadSections<T extends ProductCard | ServiceCard>(
  db: D1Database,
  config: ItemConfig,
  toCard: (row: CatalogItemRow, cover: string | null, tiers: ProductCard['tiers']) => T,
): Promise<CatalogSection<T>[]> {
  const [{ results: categories }, { results: items }] = await Promise.all([
    db
      .prepare('SELECT * FROM categories WHERE kind = ? AND is_active = 1 ORDER BY display_order ASC, name ASC')
      .bind(config.kind)
      .all<CategoryRow>(),
    db
      .prepare(`SELECT * FROM ${config.table} WHERE is_active = 1 ORDER BY display_order ASC, name ASC, id ASC`)
      .all<CatalogItemRow>(),
  ]);
  const ids = items.map((row) => row.id);
  const [covers, tiers] = await Promise.all([coverKeysByItem(db, config, ids), loadTiers(db, config, ids)]);

  const sections = categories.map((category) => ({
    category: mapCategory(category),
    items: items
      .filter((row) => row.category_id === category.id)
      .map((row) => toCard(row, covers.get(row.id) ?? null, row.show_price_on_web ? (tiers.get(row.id) ?? []) : [])),
  }));
  return sections.filter((section) => section.items.length > 0);
}

const toProductCard = (row: CatalogItemRow, cover: string | null, tiers: ProductCard['tiers']): ProductCard => ({
  ...mapProduct(row),
  coverImageKey: cover,
  tiers,
  ...cardPrices(tiers),
});

const toServiceCard = (row: CatalogItemRow, cover: string | null, tiers: ProductCard['tiers']): ServiceCard => ({
  ...mapService(row),
  coverImageKey: cover,
  fromPriceCents: cardPrices(tiers).fromPriceCents,
});

export async function loadActiveFabrics(db: D1Database): Promise<Fabric[]> {
  const { results } = await db
    .prepare('SELECT * FROM fabrics WHERE is_active = 1 ORDER BY display_order ASC, name ASC')
    .all<FabricRow>();
  return results.map(mapFabric);
}

/** GET /public/catalog: todo lo que la web necesita en una llamada. */
export async function loadPublicCatalog(db: D1Database): Promise<PublicCatalog> {
  const [products, services, fabrics] = await Promise.all([
    loadSections(db, PRODUCT_CONFIG, toProductCard),
    loadSections(db, SERVICE_CONFIG, toServiceCard),
    loadActiveFabrics(db),
  ]);
  return { products, services, fabrics };
}
