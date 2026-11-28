/**
 * Carrito del POS: funciones PURAS e inmutables (cada operación devuelve un
 * arreglo nuevo). Una línea de producto = una variante; un servicio = el
 * servicio + sus opciones; la libre no toca stock.
 *
 * `realUnitCents` es el precio REAL cobrado (regateo). `null` = sigue el precio
 * de lista, que cambia solo cuando cambia la cantidad total (escala).
 */
import { LINES_MAX, MAX_LINE_QUANTITY, type SelectedServiceOption } from '@fa/shared';

export const MAX_CART_LINES = LINES_MAX;
export const MAX_QUANTITY = MAX_LINE_QUANTITY;

interface CartLineBase {
  /** Identidad estable de la línea (variante, servicio+opciones o id único si es libre). */
  key: string;
  quantity: number;
  /** Precio real por unidad tipeado por el vendedor; null = precio de lista. */
  realUnitCents: number | null;
  note: string;
}

export interface ProductCartLine extends CartLineBase {
  kind: 'product';
  productId: number;
  variantId: number;
  name: string;
  variantLabel: string;
}

export interface ServiceCartLine extends CartLineBase {
  kind: 'service';
  serviceId: number;
  name: string;
  /** Opciones elegidas (snapshot para mostrar y recalcular recargos). */
  options: SelectedServiceOption[];
}

export interface CustomCartLine extends CartLineBase {
  kind: 'custom';
  description: string;
}

export type CartLine = ProductCartLine | ServiceCartLine | CustomCartLine;

type Draft<T extends CartLine> = Omit<T, 'key' | 'realUnitCents' | 'note'>;

export type NewCartLine =
  | Draft<ProductCartLine>
  | Draft<ServiceCartLine>
  | (Draft<CustomCartLine> & { unitPriceCents: number });

const clampQuantity = (quantity: number): number => Math.min(MAX_QUANTITY, Math.max(1, Math.trunc(quantity) || 1));

/** Clave de línea: misma variante / mismo servicio con las mismas opciones se fusionan. */
export function lineKeyFor(line: NewCartLine, uniqueId: () => string): string {
  if (line.kind === 'product') return `p:${line.variantId}`;
  if (line.kind === 'service') {
    const optionIds = line.options.map((option) => option.optionId).sort((a, b) => a - b);
    return `s:${line.serviceId}:${optionIds.join(',')}`;
  }
  return `c:${uniqueId()}`;
}

/** Agrega una línea; si ya existía una igual, suma la cantidad. Respeta el máximo de líneas. */
export function addLine(
  lines: readonly CartLine[],
  line: NewCartLine,
  uniqueId: () => string = () => crypto.randomUUID(),
): CartLine[] {
  const key = lineKeyFor(line, uniqueId);
  const existing = lines.find((candidate) => candidate.key === key);
  if (existing) {
    return lines.map((candidate) =>
      candidate.key === key ? { ...candidate, quantity: clampQuantity(candidate.quantity + line.quantity) } : candidate,
    );
  }
  if (lines.length >= MAX_CART_LINES) return [...lines];
  const quantity = clampQuantity(line.quantity);
  if (line.kind === 'custom') {
    const { unitPriceCents, ...rest } = line;
    return [...lines, { ...rest, key, quantity, realUnitCents: unitPriceCents, note: '' }];
  }
  return [...lines, { ...line, key, quantity, realUnitCents: null, note: '' }];
}

export function setQuantity(lines: readonly CartLine[], key: string, quantity: number): CartLine[] {
  return lines.map((line) => (line.key === key ? { ...line, quantity: clampQuantity(quantity) } : line));
}

/** Fija el precio real de una línea (null = volver al precio de lista). */
export function setRealPrice(lines: readonly CartLine[], key: string, realUnitCents: number | null): CartLine[] {
  return lines.map((line) => (line.key === key ? { ...line, realUnitCents } : line));
}

export function setNote(lines: readonly CartLine[], key: string, note: string): CartLine[] {
  return lines.map((line) => (line.key === key ? { ...line, note: note.slice(0, 140) } : line));
}

export function removeLine(lines: readonly CartLine[], key: string): CartLine[] {
  return lines.filter((line) => line.key !== key);
}

export function cartUnits(lines: readonly CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

export function lineLabel(line: CartLine): string {
  if (line.kind === 'custom') return line.description;
  if (line.kind === 'product') return line.variantLabel ? `${line.name} · ${line.variantLabel}` : line.name;
  return line.name;
}
