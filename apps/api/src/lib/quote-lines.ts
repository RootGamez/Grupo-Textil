/**
 * Convierte las líneas de una cotización web (solo ids y cantidades) en
 * `QuoteLineInput[]` listas para `estimateQuote`. El cliente nunca manda
 * precios: las escalas, los nombres y los recargos salen siempre de la DB, y
 * un ítem con `show_price_on_web = 0` entra con escalas vacías ("precio a confirmar").
 */
import {
  resolveServiceOptions,
  variantLabel,
  type PriceTier,
  type QuoteLineInput,
  type QuoteLineInputDto,
} from '@fa/shared';
import { PRODUCT_CONFIG, SERVICE_CONFIG, type ItemConfig } from '../db/catalog-config';
import { loadOptionGroups, loadTiers } from '../db/catalog-queries';
import { selectIn } from '../db/in-query';
import type { CatalogItemRow, VariantRow } from '../db/rows';
import { badRequest } from './http-error';

type ProductLine = Extract<QuoteLineInputDto, { kind: 'product' }>;
type ServiceLine = Extract<QuoteLineInputDto, { kind: 'service' }>;

const unique = (ids: number[]): number[] => [...new Set(ids)];

/** Ítems activos (de categoría activa) por id, con las escalas visibles en la web. */
async function loadVisibleItems(
  db: D1Database,
  config: ItemConfig,
  ids: number[],
): Promise<{ items: Map<number, CatalogItemRow>; tiers: Map<number, PriceTier[]> }> {
  const rows = await selectIn<CatalogItemRow>(
    db,
    (ph) =>
      `SELECT i.* FROM ${config.table} i JOIN categories c ON c.id = i.category_id
        WHERE i.id IN (${ph}) AND i.is_active = 1 AND c.is_active = 1`,
    ids,
  );
  const allTiers = await loadTiers(db, config, rows.map((row) => row.id));
  const tiers = new Map<number, PriceTier[]>();
  for (const row of rows) tiers.set(row.id, row.show_price_on_web ? (allTiers.get(row.id) ?? []) : []);
  return { items: new Map(rows.map((row) => [row.id, row])), tiers };
}

async function loadVariants(db: D1Database, ids: number[]): Promise<Map<number, VariantRow>> {
  const rows = await selectIn<VariantRow>(
    db,
    (ph) => `SELECT * FROM product_variants WHERE id IN (${ph}) AND is_active = 1`,
    ids,
  );
  return new Map(rows.map((row) => [row.id, row]));
}

export async function buildQuoteLineInputs(
  db: D1Database,
  lines: readonly QuoteLineInputDto[],
): Promise<QuoteLineInput[]> {
  const productLines = lines.filter((line): line is ProductLine => line.kind === 'product');
  const serviceLines = lines.filter((line): line is ServiceLine => line.kind === 'service');
  const productIds = unique(productLines.map((line) => line.productId));
  const serviceIds = unique(serviceLines.map((line) => line.serviceId));
  const variantIds = unique(productLines.flatMap((line) => (line.variantId === undefined ? [] : [line.variantId])));

  const [products, services, variants, groups] = await Promise.all([
    loadVisibleItems(db, PRODUCT_CONFIG, productIds),
    loadVisibleItems(db, SERVICE_CONFIG, serviceIds),
    loadVariants(db, variantIds),
    loadOptionGroups(db, serviceIds, true),
  ]);

  return lines.map((line): QuoteLineInput => {
    if (line.kind === 'product') {
      const product = products.items.get(line.productId);
      if (!product) throw badRequest(`Producto no disponible: ${line.productId}`);
      const variant = line.variantId === undefined ? undefined : variants.get(line.variantId);
      if (line.variantId !== undefined && variant?.product_id !== product.id) {
        throw badRequest(`Variante no disponible: ${line.variantId}`);
      }
      return {
        kind: 'product',
        productId: product.id,
        variantId: variant?.id ?? null,
        variantLabel: variant ? variantLabel(variant) : '',
        name: product.name,
        slug: product.slug,
        quantity: line.quantity,
        tiers: products.tiers.get(product.id) ?? [],
      };
    }
    const service = services.items.get(line.serviceId);
    if (!service) throw badRequest(`Servicio no disponible: ${line.serviceId}`);
    const selection = resolveServiceOptions(groups.get(service.id) ?? [], line.optionIds);
    if (!selection.ok) throw badRequest(`${service.name}: ${selection.error}`);
    return {
      kind: 'service',
      serviceId: service.id,
      name: service.name,
      slug: service.slug,
      quantity: line.quantity,
      tiers: services.tiers.get(service.id) ?? [],
      options: selection.options,
    };
  });
}
