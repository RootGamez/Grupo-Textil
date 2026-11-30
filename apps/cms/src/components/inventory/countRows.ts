import { compareSizes, type StockRow } from '@fa/shared';

export interface CountRow {
  variantId: number;
  /** Talla ("Única" cuando la variante no tiene talla). */
  size: string;
  systemQty: number;
}

export interface CountGroup {
  /** '' = sin color. */
  color: string;
  rows: CountRow[];
}

/** Agrupa las variantes por color (orden alfabético) y dentro por talla (S, M, L, XL…), con la cantidad del sistema en un puesto. */
export function groupCountRows(stock: readonly StockRow[], variantIds: readonly number[], locationId: number): CountGroup[] {
  const wanted = new Set(variantIds);
  const groups = new Map<string, Array<CountRow & { rawSize: string }>>();
  for (const row of stock) {
    if (!wanted.has(row.variantId)) continue;
    const list = groups.get(row.color) ?? [];
    list.push({ variantId: row.variantId, size: row.size || 'Única', rawSize: row.size, systemQty: row.byLocation[locationId] ?? 0 });
    groups.set(row.color, list);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'es'))
    .map(([color, list]) => ({
      color,
      rows: list
        .sort((a, b) => compareSizes(a.rawSize, b.rawSize))
        .map(({ variantId, size, systemQty }) => ({ variantId, size, systemQty })),
    }));
}

/** Ítems del ajuste: solo las tallas con conteo escrito (vacío = no se ajusta). */
export function buildCountItems(counts: Readonly<Record<number, number | null>>): Array<{ variantId: number; countedQty: number }> {
  return Object.entries(counts).flatMap(([id, counted]) => (counted == null ? [] : [{ variantId: Number(id), countedQty: counted }]));
}

/** Diferencia contado - sistema; null si no se contó. */
export const countDiff = (counted: number | null | undefined, systemQty: number): number | null =>
  counted == null ? null : counted - systemQty;

/** "+2", "−1" o "0" (con signo menos tipográfico). */
export const formatDiff = (diff: number): string => (diff > 0 ? `+${diff}` : diff < 0 ? `−${Math.abs(diff)}` : '0');
