/**
 * Precios del carrito (puro). La lista se calcula igual que la API
 * (`estimateQuote`: escala por cantidad TOTAL del producto o servicio) solo
 * para MOSTRAR; la API recalcula siempre.
 */
import {
  estimateQuote,
  lineDiscountCents,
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

function priceOne(
  line: CartLine,
  listUnit: number | null,
  tierQuantity: number,
  missing: boolean,
  index: CatalogIndex,
): PricedCartLine {
  const unit = line.realUnitCents ?? listUnit;
  const base = { line, listUnitCents: listUnit, unitCents: unit, tierQuantity, missing, needsPrice: unit === null };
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

/** Líneas con lista, real y descuento. Las libres tienen lista = real. */
export function priceCart(lines: readonly CartLine[], index: CatalogIndex): PricedCartLine[] {
  const quoteInputs = lines.map((line) => toQuoteLine(line, index));
  const estimated = estimateQuote(quoteInputs.filter((input): input is QuoteLineInput => input !== null));
  let cursor = 0;
  return lines.map((line, position) => {
    if (line.kind === 'custom') return priceOne(line, line.realUnitCents, line.quantity, false, index);
    if (quoteInputs[position] === null) return priceOne(line, null, line.quantity, true, index);
    const quoted = estimated.lines[cursor]!;
    cursor += 1;
    return priceOne(line, quoted.unitPriceCents, quoted.tierQuantity, false, index);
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

/** Motivos por los que el carrito aún no se puede cobrar (vacío = listo). */
export function cartBlockers(priced: readonly PricedCartLine[]): string[] {
  const issues: string[] = [];
  if (priced.length === 0) issues.push('Agrega al menos un producto o servicio.');
  if (priced.some((row) => row.missing)) issues.push('Hay ítems que ya no están disponibles en este puesto. Quítalos.');
  if (priced.some((row) => row.needsPrice)) issues.push('Pon el precio en los ítems que no tienen precio de lista.');
  return issues;
}
