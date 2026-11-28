/**
 * Precios del dominio (funciones puras, sin DB). Reglas:
 *
 *  · Escalas (menor/mayor): se aplica la escala de MAYOR `minQty` ≤ cantidad.
 *    La cantidad que decide la escala es la TOTAL del producto/servicio en la
 *    cotización o venta (12 polos en tallas mezcladas = precio por docena).
 *  · Servicio: unitario = escala(cantidad) + Σ recargos de opciones (por unidad).
 *  · Regateo: cada línea guarda lista (sugerido) y real (cobrado); el
 *    descuento es (lista − real) × cantidad y puede ser negativo.
 *
 * La web usa `estimateQuote` para el aproximado; la API lo usa para
 * recalcular cotizaciones y para el precio de lista del POS. Nadie confía
 * en precios de lista enviados por el cliente.
 */
import { MAX_CENTS } from './money';
import type { OptionSelection, PriceTier, SelectedServiceOption } from './types';

export const MAX_PRICE_TIERS = 10;

function assertQuantity(quantity: number): void {
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new RangeError(`cantidad inválida: ${quantity}`);
  }
}

/** Copia ordenada por `minQty` ascendente (no muta la entrada). */
export function sortTiers(tiers: readonly PriceTier[]): PriceTier[] {
  return [...tiers].sort((a, b) => a.minQty - b.minQty);
}

/** Escala aplicable a `quantity`, o null si no hay ninguna con `minQty` ≤ cantidad. */
export function resolveTier(tiers: readonly PriceTier[], quantity: number): PriceTier | null {
  assertQuantity(quantity);
  let best: PriceTier | null = null;
  for (const tier of tiers) {
    if (tier.minQty <= quantity && (best === null || tier.minQty > best.minQty)) best = tier;
  }
  return best;
}

/** Precio unitario (céntimos) para `quantity`, o null si el ítem no tiene precio. */
export function resolveTierPrice(tiers: readonly PriceTier[], quantity: number): number | null {
  return resolveTier(tiers, quantity)?.unitPriceCents ?? null;
}

/** Precio por menor (escala de 1), o null si no tiene escalas. */
export function retailPriceCents(tiers: readonly PriceTier[]): number | null {
  return tiers.find((tier) => tier.minQty === 1)?.unitPriceCents ?? null;
}

/** Siguiente escala por mayor por encima de `quantity` ("lleva 12 y paga S/ 20 c/u"). */
export function nextTier(tiers: readonly PriceTier[], quantity: number): PriceTier | null {
  return sortTiers(tiers).find((tier) => tier.minQty > quantity) ?? null;
}

/**
 * Valida un set completo de escalas (lo que el CMS reemplaza de una vez).
 * Lista vacía = sin precio ("A consultar"). Devuelve el mensaje o null.
 */
export function tiersError(tiers: readonly PriceTier[]): string | null {
  if (tiers.length === 0) return null;
  if (tiers.length > MAX_PRICE_TIERS) return `máximo ${MAX_PRICE_TIERS} escalas por ítem`;
  for (const tier of tiers) {
    if (!Number.isSafeInteger(tier.minQty) || tier.minQty < 1) return 'la cantidad mínima debe ser un entero ≥ 1';
    if (!Number.isSafeInteger(tier.unitPriceCents) || tier.unitPriceCents < 1 || tier.unitPriceCents > MAX_CENTS) {
      return 'el precio de cada escala debe ser un monto en céntimos mayor a 0';
    }
  }
  const sorted = sortTiers(tiers);
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i]!.minQty === sorted[i - 1]!.minQty) return `escala duplicada para la cantidad ${sorted[i]!.minQty}`;
    if (sorted[i]!.unitPriceCents > sorted[i - 1]!.unitPriceCents) {
      return `el precio desde ${sorted[i]!.minQty} unidades no puede ser mayor que el de ${sorted[i - 1]!.minQty}`;
    }
  }
  if (sorted[0]!.minQty !== 1) return 'falta la escala desde cantidad 1 (precio por menor)';
  return null;
}

// ── Opciones de servicio ────────────────────────────────────────────────────

export interface OptionForSelection {
  id: number;
  label: string;
  surchargeCents: number;
  isActive: boolean;
}

export interface OptionGroupForSelection {
  id: number;
  name: string;
  selection: OptionSelection;
  isRequired: boolean;
  options: readonly OptionForSelection[];
}

export type ServiceSelectionResult =
  | { ok: true; options: SelectedServiceOption[] }
  | { ok: false; error: string };

/**
 * Valida la elección de opciones de un servicio y la congela como snapshot
 * (orden: grupos y opciones tal como vienen, normalmente por display_order).
 * Reglas: ids existentes y activos, sin repetir; a lo más una por grupo
 * 'single'; al menos una en grupos obligatorios.
 */
export function resolveServiceOptions(
  groups: readonly OptionGroupForSelection[],
  selectedOptionIds: readonly number[],
): ServiceSelectionResult {
  const selected = new Set(selectedOptionIds);
  if (selected.size !== selectedOptionIds.length) return { ok: false, error: 'Opción repetida' };

  const known = new Set(groups.flatMap((group) => group.options.filter((o) => o.isActive).map((o) => o.id)));
  const unknown = selectedOptionIds.find((id) => !known.has(id));
  if (unknown !== undefined) return { ok: false, error: `Opción no disponible: ${unknown}` };

  const options: SelectedServiceOption[] = [];
  for (const group of groups) {
    const chosen = group.options.filter((option) => option.isActive && selected.has(option.id));
    if (group.selection === 'single' && chosen.length > 1) {
      return { ok: false, error: `Elige solo una opción de "${group.name}"` };
    }
    if (group.isRequired && chosen.length === 0) {
      return { ok: false, error: `Elige una opción de "${group.name}"` };
    }
    for (const option of chosen) {
      options.push({ optionId: option.id, groupName: group.name, label: option.label, surchargeCents: option.surchargeCents });
    }
  }
  return { ok: true, options };
}

/** Σ recargos por unidad. */
export function surchargeTotal(options: readonly SelectedServiceOption[]): number {
  return options.reduce((sum, option) => sum + option.surchargeCents, 0);
}

// ── Cotización ──────────────────────────────────────────────────────────────

interface QuoteLineBase {
  name: string;
  slug?: string | null;
  quantity: number;
  /** Escalas del ítem; vacías = sin precio público ("A consultar"). */
  tiers: readonly PriceTier[];
}

export interface ProductQuoteLineInput extends QuoteLineBase {
  kind: 'product';
  productId: number;
  variantId?: number | null;
  variantLabel?: string;
}

export interface ServiceQuoteLineInput extends QuoteLineBase {
  kind: 'service';
  serviceId: number;
  /** Ya validadas con `resolveServiceOptions`. */
  options?: readonly SelectedServiceOption[];
}

export type QuoteLineInput = ProductQuoteLineInput | ServiceQuoteLineInput;

export interface EstimatedQuoteLine {
  kind: 'product' | 'service';
  productId: number | null;
  serviceId: number | null;
  variantId: number | null;
  name: string;
  variantLabel: string;
  slug: string | null;
  options: SelectedServiceOption[];
  quantity: number;
  /** Cantidad total del mismo ítem en la cotización: la que decide la escala. */
  tierQuantity: number;
  appliedMinQty: number | null;
  baseUnitPriceCents: number | null;
  /** Recargos por unidad (0 en productos). */
  surchargeCents: number;
  /** base + recargos; null = precio a confirmar. */
  unitPriceCents: number | null;
  lineTotalCents: number | null;
}

export interface EstimatedQuote {
  lines: EstimatedQuoteLine[];
  /** Suma solo de las líneas con precio. */
  totalCents: number;
  hasUnpricedLines: boolean;
}

const lineKey = (line: QuoteLineInput): string =>
  line.kind === 'product' ? `p:${line.productId}` : `s:${line.serviceId}`;

function estimateLine(line: QuoteLineInput, tierQuantity: number): EstimatedQuoteLine {
  const tier = resolveTier(line.tiers, tierQuantity);
  const options = line.kind === 'service' ? [...(line.options ?? [])] : [];
  const surchargeCents = surchargeTotal(options);
  const unitPriceCents = tier ? tier.unitPriceCents + surchargeCents : null;
  return {
    kind: line.kind,
    productId: line.kind === 'product' ? line.productId : null,
    serviceId: line.kind === 'service' ? line.serviceId : null,
    variantId: line.kind === 'product' ? (line.variantId ?? null) : null,
    name: line.name,
    variantLabel: line.kind === 'product' ? (line.variantLabel ?? '') : '',
    slug: line.slug ?? null,
    options,
    quantity: line.quantity,
    tierQuantity,
    appliedMinQty: tier?.minQty ?? null,
    baseUnitPriceCents: tier?.unitPriceCents ?? null,
    surchargeCents,
    unitPriceCents,
    lineTotalCents: unitPriceCents === null ? null : unitPriceCents * line.quantity,
  };
}

/** Precio aproximado de una cotización (productos y servicios). */
export function estimateQuote(lines: readonly QuoteLineInput[]): EstimatedQuote {
  const totals = new Map<string, number>();
  for (const line of lines) {
    assertQuantity(line.quantity);
    const key = lineKey(line);
    totals.set(key, (totals.get(key) ?? 0) + line.quantity);
  }
  const estimated = lines.map((line) => estimateLine(line, totals.get(lineKey(line))!));
  return {
    lines: estimated,
    totalCents: estimated.reduce((sum, line) => sum + (line.lineTotalCents ?? 0), 0),
    hasUnpricedLines: estimated.some((line) => line.unitPriceCents === null),
  };
}

// ── Regateo (lista vs real) ─────────────────────────────────────────────────

export interface PricedLine {
  quantity: number;
  listUnitPriceCents: number;
  unitPriceCents: number;
}

export interface LinesSummary {
  listTotalCents: number;
  totalCents: number;
  /** listTotal − total; negativo si se cobró por encima de lista. */
  discountCents: number;
}

/** Descuento por regateo de una línea: (lista − real) × cantidad. */
export function lineDiscountCents(line: PricedLine): number {
  return (line.listUnitPriceCents - line.unitPriceCents) * line.quantity;
}

/** Totales de lista, real y descuento de un conjunto de líneas (venta o pedido). */
export function summarizeLines(lines: readonly PricedLine[]): LinesSummary {
  const listTotalCents = lines.reduce((sum, line) => sum + line.listUnitPriceCents * line.quantity, 0);
  const totalCents = lines.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0);
  return { listTotalCents, totalCents, discountCents: listTotalCents - totalCents };
}

/** % de descuento con un decimal ((lista − real) / lista). null si lista ≤ 0. */
export function discountPercent(listCents: number, realCents: number): number | null {
  if (listCents <= 0) return null;
  return Math.round(((listCents - realCents) / listCents) * 1000) / 10;
}
