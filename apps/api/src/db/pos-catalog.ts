import {
  compareSizes,
  type PriceTier,
  type ProductCard,
  type ServiceCard,
  type ServiceOptionGroup,
  type VariantStock,
} from '@fa/shared';
import { cardPrices } from '../lib/catalog-cards';
import { PRODUCT_CONFIG, SERVICE_CONFIG } from './catalog-config';
import { loadOptionGroups, loadTiers } from './catalog-queries';
import { coverKeysByItem } from './covers';
import { selectIn } from './in-query';
import { mapProduct, mapService, mapVariant, type CatalogItemRow, type VariantRow } from './rows';

/** Producto del POS: tarjeta con TODAS las escalas + variantes activas con el stock del puesto. */
export interface PosProduct extends ProductCard {
  variants: VariantStock[];
}

/** Servicio del POS: escalas completas y grupos con sus opciones activas. */
export interface PosService extends ServiceCard {
  tiers: PriceTier[];
  optionGroups: ServiceOptionGroup[];
}

type VariantStockRow = VariantRow & { quantity: number };

async function loadActiveItems(db: D1Database, table: 'products' | 'services'): Promise<CatalogItemRow[]> {
  const { results } = await db
    .prepare(`SELECT * FROM ${table} WHERE is_active = 1 ORDER BY display_order ASC, name ASC, id ASC`)
    .all<CatalogItemRow>();
  return results;
}

export async function loadPosProducts(db: D1Database, locationId: number): Promise<PosProduct[]> {
  const products = await loadActiveItems(db, 'products');
  const ids = products.map((row) => row.id);
  const [covers, tiers, variantRows] = await Promise.all([
    coverKeysByItem(db, PRODUCT_CONFIG, ids),
    loadTiers(db, PRODUCT_CONFIG, ids),
    selectIn<VariantStockRow>(
      db,
      (ph) =>
        `SELECT v.*, COALESCE(l.quantity, 0) AS quantity
           FROM product_variants v
           LEFT JOIN inventory_levels l ON l.variant_id = v.id AND l.location_id = ?
          WHERE v.is_active = 1 AND v.product_id IN (${ph})
          ORDER BY v.display_order ASC, v.id ASC`,
      ids,
      [locationId],
    ),
  ]);
  return products.map((row) => {
    const itemTiers = tiers.get(row.id) ?? [];
    const variants = variantRows
      .filter((variant) => variant.product_id === row.id)
      .map((variant): VariantStock => ({ ...mapVariant(variant), productName: row.name, quantity: variant.quantity }))
      .sort((a, b) => compareSizes(a.size, b.size) || a.color.localeCompare(b.color, 'es') || a.id - b.id);
    return { ...mapProduct(row), coverImageKey: covers.get(row.id) ?? null, tiers: itemTiers, ...cardPrices(itemTiers), variants };
  });
}

export async function loadPosServices(db: D1Database): Promise<PosService[]> {
  const services = await loadActiveItems(db, 'services');
  const ids = services.map((row) => row.id);
  const [covers, tiers, groups] = await Promise.all([
    coverKeysByItem(db, SERVICE_CONFIG, ids),
    loadTiers(db, SERVICE_CONFIG, ids),
    loadOptionGroups(db, ids, true),
  ]);
  return services.map((row) => {
    const itemTiers = tiers.get(row.id) ?? [];
    return {
      ...mapService(row),
      coverImageKey: covers.get(row.id) ?? null,
      fromPriceCents: cardPrices(itemTiers).fromPriceCents,
      tiers: itemTiers,
      optionGroups: groups.get(row.id) ?? [],
    };
  });
}
