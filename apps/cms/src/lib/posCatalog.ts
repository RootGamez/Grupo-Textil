/**
 * Catálogo del POS (puro): normaliza la respuesta de GET /pos/catalog,
 * busca sin tildes y arma el índice por variante que usa el carrito.
 */
import { compareSizes, nextTier, resolveTierPrice, retailPriceCents, sortTiers, type PriceTier, type VariantStock } from '@fa/shared';
import type { PosCatalog, PosProduct, PosService, RawPosCatalog } from './ops/types';

/** Con esta cantidad o menos (y > 0) se avisa "poco stock". */
export const LOW_STOCK_THRESHOLD = 3;

export type StockState = 'ok' | 'low' | 'zero' | 'negative';

export function stockState(quantity: number): StockState {
  if (quantity < 0) return 'negative';
  if (quantity === 0) return 'zero';
  return quantity <= LOW_STOCK_THRESHOLD ? 'low' : 'ok';
}

const collator = new Intl.Collator('es', { sensitivity: 'base' });

/** Minúsculas sin tildes para comparar texto de búsqueda. */
export function foldText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

function normalizeProduct(product: RawPosCatalog['products'][number]): PosProduct {
  const variants = (product.variants ?? [])
    .filter((variant) => variant.isActive !== false)
    .sort((a, b) => compareSizes(a.size, b.size) || collator.compare(a.color, b.color));
  return { ...product, categoryName: product.categoryName ?? '', tiers: sortTiers(product.tiers ?? []), variants };
}

function normalizeService(service: RawPosCatalog['services'][number]): PosService {
  return { ...service, categoryName: service.categoryName ?? '', tiers: sortTiers(service.tiers ?? []), optionGroups: service.optionGroups ?? [] };
}

/** Tolera campos ausentes: la pantalla nunca se rompe por un catálogo incompleto. */
export function normalizeCatalog(raw: Partial<RawPosCatalog> | null | undefined): PosCatalog {
  const byName = <T extends { name: string }>(a: T, b: T) => collator.compare(a.name, b.name);
  return {
    products: (raw?.products ?? []).map(normalizeProduct).sort(byName),
    services: (raw?.services ?? []).map(normalizeService).sort(byName),
  };
}

export interface VariantRef {
  product: PosProduct;
  variant: VariantStock;
}

export interface CatalogIndex {
  products: ReadonlyMap<number, PosProduct>;
  services: ReadonlyMap<number, PosService>;
  variants: ReadonlyMap<number, VariantRef>;
}

export const EMPTY_INDEX: CatalogIndex = { products: new Map(), services: new Map(), variants: new Map() };

export function buildIndex(catalog: PosCatalog): CatalogIndex {
  const variants = new Map<number, VariantRef>();
  for (const product of catalog.products) {
    for (const variant of product.variants) variants.set(variant.id, { product, variant });
  }
  return {
    products: new Map(catalog.products.map((product) => [product.id, product])),
    services: new Map(catalog.services.map((service) => [service.id, service])),
    variants,
  };
}

/** Filtra por nombre o categoría, sin tildes ni mayúsculas. Consulta vacía = todo. */
export function searchItems<T extends { name: string; categoryName: string }>(items: readonly T[], query: string): T[] {
  const needle = foldText(query);
  if (needle === '') return [...items];
  return items.filter((item) => foldText(`${item.name} ${item.categoryName}`).includes(needle));
}

/** Tallas distintas del producto, ordenadas ('' = única). */
export function sizesOf(product: PosProduct): string[] {
  return [...new Set(product.variants.map((variant) => variant.size))].sort(compareSizes);
}

/** Colores disponibles para una talla (o todos si size es null). */
export function colorsFor(product: PosProduct, size: string | null): string[] {
  const pool = size === null ? product.variants : product.variants.filter((variant) => variant.size === size);
  return [...new Set(pool.map((variant) => variant.color))].sort((a, b) => collator.compare(a, b));
}

export function findVariant(product: PosProduct, size: string, color: string): VariantStock | undefined {
  return product.variants.find((variant) => variant.size === size && variant.color === color);
}

export interface PriceHint {
  /** Precio por menor (escala de 1); null = "A consultar". */
  retailCents: number | null;
  /** Precio más bajo de la lista de escalas. */
  lowestCents: number | null;
  /** Cantidad desde la que rige el precio más bajo. */
  lowestFromQty: number | null;
}

export function priceHint(tiers: readonly PriceTier[]): PriceHint {
  if (tiers.length === 0) return { retailCents: null, lowestCents: null, lowestFromQty: null };
  const sorted = sortTiers(tiers);
  const lowest = sorted[sorted.length - 1]!;
  return {
    retailCents: retailPriceCents(tiers),
    lowestCents: lowest.unitPriceCents,
    lowestFromQty: lowest.minQty > 1 ? lowest.minQty : null,
  };
}

/** Precio de lista para una cantidad total (null = sin precio). */
export function listPriceFor(tiers: readonly PriceTier[], totalQuantity: number): number | null {
  return totalQuantity >= 1 ? resolveTierPrice(tiers, totalQuantity) : null;
}

/** "Lleva 12 y paga S/ 20 c/u": siguiente escala por mayor, o null si ya está en la mejor. */
export function nextTierHint(tiers: readonly PriceTier[], totalQuantity: number): PriceTier | null {
  return totalQuantity >= 1 ? nextTier(tiers, totalQuantity) : null;
}

/** Qué pestaña mostrar primero según el tipo de puesto. */
export function defaultCatalogTab(kind: 'retail' | 'services' | 'mixed' | undefined): 'products' | 'services' {
  return kind === 'services' ? 'services' : 'products';
}
