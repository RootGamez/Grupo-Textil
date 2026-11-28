/**
 * Precios del carrito (puro). La lista se calcula igual que la API
 * (`estimateQuote`: escala por cantidad TOTAL del producto o servicio) solo
 * para MOSTRAR; la API recalcula siempre.
 */
import {
  estimateQuote,
  formatBasisPoints,
  formatPEN,
  lineDiscountCents,
  minSellerUnitCents,
  summarizeLines,
  type PriceTier,
  type QuoteLineInput,
} from '@fa/shared';
import type { CartLine } from './posCart';
import { nextTierHint, type CatalogIndex } from './posCatalog';

export interface PricedCartLine {
  line: CartLine;
  /** Lista por unidad para la cantidad total; null = el ítem no tiene precio. */
  listUnitCents: number | null;
  /** Precio real por unidad (tipeado, o el de lista); null = falta precio. */
  unitCents: number | null;
  lineTotalCents: number;
  /** (lista − real) × cantidad; 0 si no hay lista; negativo = cobrado sobre lista. */
  discountCents: number;
  /** Cantidad total del mismo ítem (la que decide la escala). */
  tierQuantity: number;
  /** Sugerencia de escala: "lleva N y paga X". */
  upsell: PriceTier | null;
  /** Falta definir el precio (ítem sin escalas y sin precio tipeado). */
  needsPrice: boolean;
  /** El ítem ya no está en el catálogo del puesto. */
  missing: boolean;
  /** Precio mínimo por unidad para un seller (tope de regateo); null = sin tope (admin, sin lista o línea libre). */
  minUnitCents: number | null;
  /** El real tipeado baja del mínimo permitido (la API lo rechazaría con 422). */
  belowMinimum: boolean;
}

function toQuoteLine(line: CartLine, index: CatalogIndex): QuoteLineInput | null {
  if (line.kind === 'product') {
    const ref = index.variants.get(line.variantId);
    if (!ref) return null;
    return {
      kind: 'product',
      productId: line.productId,
      variantId: line.variantId,
      name: line.name,
      variantLabel: line.variantLabel,
      quantity: line.quantity,
      tiers: ref.product.tiers,
    };
  }
  if (line.kind === 'service') {
    const service = index.services.get(line.serviceId);
    if (!service) return null;
    return { kind: 'service', serviceId: line.serviceId, name: line.name, quantity: line.quantity, tiers: service.tiers, options: line.options };
  }
  return null;
}

function tiersOf(line: CartLine, index: CatalogIndex): readonly PriceTier[] {
  if (line.kind === 'product') return index.variants.get(line.variantId)?.product.tiers ?? [];
  if (line.kind === 'service') return index.services.get(line.serviceId)?.tiers ?? [];
  return [];
}

/** Mínimo por unidad con tope de regateo; las líneas libres y los ítems sin lista no tienen tope. */
function minimumFor(line: CartLine, listUnit: number | null, maxDiscountBp: number | null): number | null {
  if (maxDiscountBp === null || line.kind === 'custom' || listUnit === null) return null;
  return minSellerUnitCents(listUnit, maxDiscountBp);
}

function priceOne(
  line: CartLine,
  listUnit: number | null,
  tierQuantity: number,
  missing: boolean,
  index: CatalogIndex,
  maxDiscountBp: number | null,
): PricedCartLine {
  const unit = line.realUnitCents ?? listUnit;
  const minUnitCents = minimumFor(line, listUnit, maxDiscountBp);
  const belowMinimum = minUnitCents !== null && unit !== null && unit < minUnitCents;
  const base = {
    line,
    listUnitCents: listUnit,
    unitCents: unit,
    tierQuantity,
    missing,
    needsPrice: unit === null,
    minUnitCents,
    belowMinimum,
  };
  if (unit === null) return { ...base, lineTotalCents: 0, discountCents: 0, upsell: null };
  const discountCents =
    listUnit === null ? 0 : lineDiscountCents({ quantity: line.quantity, listUnitPriceCents: listUnit, unitPriceCents: unit });
  return {
    ...base,
    lineTotalCents: unit * line.quantity,
    discountCents,
    upsell: line.kind === 'custom' ? null : nextTierHint(tiersOf(line, index), tierQuantity),
  };
}

/**
 * Líneas con lista, real y descuento. Las libres tienen lista = real.
 * `maxDiscountBp` (solo seller) activa el aviso de tope de regateo; `null` = sin tope.
 */
export function priceCart(
  lines: readonly CartLine[],
  index: CatalogIndex,
  maxDiscountBp: number | null = null,
): PricedCartLine[] {
  const quoteInputs = lines.map((line) => toQuoteLine(line, index));
  const estimated = estimateQuote(quoteInputs.filter((input): input is QuoteLineInput => input !== null));
  let cursor = 0;
  return lines.map((line, position) => {
    if (line.kind === 'custom') return priceOne(line, line.realUnitCents, line.quantity, false, index, maxDiscountBp);
    if (quoteInputs[position] === null) return priceOne(line, null, line.quantity, true, index, maxDiscountBp);
    const quoted = estimated.lines[cursor]!;
    cursor += 1;
    return priceOne(line, quoted.unitPriceCents, quoted.tierQuantity, false, index, maxDiscountBp);
  });
}

export interface CartTotals {
  listTotalCents: number;
  totalCents: number;
  discountCents: number;
}

export function cartTotals(priced: readonly PricedCartLine[]): CartTotals {
  return summarizeLines(
    priced.map(({ line, listUnitCents, unitCents }) => ({
      quantity: line.quantity,
      listUnitPriceCents: listUnitCents ?? unitCents ?? 0,
      unitPriceCents: unitCents ?? 0,
    })),
  );
}

/** Mensaje de una línea que baja del mínimo permitido; null si cumple. */
export function minimumMessage(row: PricedCartLine, maxDiscountBp: number | null): string | null {
  if (!row.belowMinimum || row.minUnitCents === null || maxDiscountBp === null) return null;
  return `Mínimo ${formatPEN(row.minUnitCents)} c/u (tope de regateo ${formatBasisPoints(maxDiscountBp)}%)`;
}

/** Motivos por los que el carrito aún no se puede cobrar (vacío = listo). El servidor sigue siendo la autoridad. */
export function cartBlockers(priced: readonly PricedCartLine[]): string[] {
  const issues: string[] = [];
  if (priced.length === 0) issues.push('Agrega al menos un producto o servicio.');
  if (priced.some((row) => row.missing)) issues.push('Hay ítems que ya no están disponibles en este puesto. Quítalos.');
  if (priced.some((row) => row.needsPrice)) issues.push('Pon el precio en los ítems que no tienen precio de lista.');
  if (priced.some((row) => row.belowMinimum)) {
    issues.push('Hay precios por debajo del mínimo permitido. Sube el precio o pide a un administrador que venda.');
  }
  return issues;
}
