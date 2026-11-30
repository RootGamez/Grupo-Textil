import { compareSizes, type StockRow } from '@fa/shared';

/** Hasta esta cantidad (inclusive, y mayor que 0) una talla se marca como "poco stock". */
export const LOW_STOCK_MAX = 3;

export type StockLevel = 'negative' | 'zero' | 'low' | 'ok';

export function stockLevel(qty: number): StockLevel {
  if (qty < 0) return 'negative';
  if (qty === 0) return 'zero';
  return qty <= LOW_STOCK_MAX ? 'low' : 'ok';
}

export interface VariantStock {
  variantId: number;
  size: string;
  color: string;
  sku: string | null;
  qty: number;
  /** Algún puesto visible tiene esta talla en negativo (aunque la suma de puestos no lo sea). */
  hasNegative: boolean;
}

/** Nivel de una talla: un negativo en cualquier puesto manda, para que no se esconda en la suma. */
export const variantLevel = (v: Pick<VariantStock, 'qty' | 'hasNegative'>): StockLevel =>
  v.hasNegative ? 'negative' : stockLevel(v.qty);

export interface ColorGroup {
  /** '' = sin color. */
  color: string;
  variants: VariantStock[];
  total: number;
}

export interface ProductStock {
  productId: number;
  name: string;
  coverImageKey: string | null;
  total: number;
  variants: VariantStock[];
  /** Variantes agrupadas por color (una sola con color '' cuando el producto no tiene colores). */
  colors: ColorGroup[];
  negativeCount: number;
  lowCount: number;
}

export const normalizeText = (text: string): string =>
  text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Cantidad de una variante sumando los puestos pedidos. */
export const qtyIn = (row: Pick<StockRow, 'byLocation'>, locationIds: readonly number[]): number =>
  locationIds.reduce((sum, id) => sum + (row.byLocation[id] ?? 0), 0);

/**
 * Agrupa las filas de stock (una por variante) en una tarjeta por producto. `locationIds` son los
 * puestos que se suman (uno = vista de ese puesto). Las tallas salen ordenadas S, M, L, XL…
 */
export function groupStockByProduct(rows: readonly StockRow[], locationIds: readonly number[]): ProductStock[] {
  const byProduct = new Map<number, ProductStock>();
  for (const row of rows) {
    let product = byProduct.get(row.productId);
    if (!product) {
      product = {
        productId: row.productId,
        name: row.productName,
        coverImageKey: row.coverImageKey ?? null,
        total: 0,
        variants: [],
        colors: [],
        negativeCount: 0,
        lowCount: 0,
      };
      byProduct.set(row.productId, product);
    }
    const qty = qtyIn(row, locationIds);
    const hasNegative = locationIds.some((id) => (row.byLocation[id] ?? 0) < 0);
    const variant: VariantStock = { variantId: row.variantId, size: row.size, color: row.color, sku: row.sku, qty, hasNegative };
    product.variants.push(variant);
    product.total += qty;
    const level = variantLevel(variant);
    if (level === 'negative') product.negativeCount += 1;
    if (level === 'low') product.lowCount += 1;
  }

  for (const product of byProduct.values()) {
    product.variants.sort((a, b) => a.color.localeCompare(b.color, 'es') || compareSizes(a.size, b.size));
    const groups = new Map<string, ColorGroup>();
    for (const variant of product.variants) {
      const group = groups.get(variant.color) ?? { color: variant.color, variants: [], total: 0 };
      group.variants.push(variant);
      group.total += variant.qty;
      groups.set(variant.color, group);
    }
    product.colors = [...groups.values()];
  }
  return [...byProduct.values()];
}

/** Filtro de la lista: texto (producto, talla, color, SKU) y/o solo productos con alguna talla en negativo. */
export function filterProducts(
  products: readonly ProductStock[],
  rows: readonly StockRow[],
  options: { search: string; onlyNegative: boolean },
): ProductStock[] {
  const query = normalizeText(options.search.trim());
  const haystack = new Map<number, string>();
  if (query) {
    for (const row of rows) {
      const text = normalizeText(`${row.productName} ${row.size} ${row.color} ${row.sku ?? ''}`);
      haystack.set(row.productId, `${haystack.get(row.productId) ?? ''} ${text}`);
    }
  }
  return products.filter((product) => {
    if (options.onlyNegative && product.negativeCount === 0) return false;
    return !query || (haystack.get(product.productId) ?? '').includes(query);
  });
}

/** Texto de una talla: "Única" cuando la variante no tiene talla ni color. */
export const sizeText = (variant: Pick<VariantStock, 'size' | 'color'>, withColor = false): string => {
  const parts = [variant.size, withColor ? variant.color : ''].filter(Boolean);
  return parts.length ? parts.join(' / ') : 'Única';
};

export interface StockItemDraft {
  variantId: number;
  quantity: number;
}

/** Ítems a enviar al ingreso de producción: solo cantidades enteras > 0. */
export function stockItemsFromDraft(draft: Readonly<Record<number, number>>): StockItemDraft[] {
  return Object.entries(draft).flatMap(([id, quantity]) =>
    Number.isInteger(quantity) && quantity > 0 ? [{ variantId: Number(id), quantity }] : [],
  );
}

/** Nivel de un producto entero: un negativo en cualquier talla manda; si no, el total. */
export const productLevel = (product: Pick<ProductStock, 'total' | 'negativeCount'>): StockLevel =>
  product.negativeCount > 0 ? 'negative' : stockLevel(product.total);

export const findProduct = (products: readonly ProductStock[], productId: number): ProductStock | undefined =>
  products.find((p) => p.productId === productId);
