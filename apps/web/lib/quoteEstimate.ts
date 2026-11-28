/**
 * Cotizador de la landing: envoltorio fino sobre `@fa/shared` (pricing y
 * whatsapp). Las reglas de escala viven en un solo lugar; aquí solo se adapta
 * la forma que usan QuoteTeaser, FeaturedProducts y TierRuler.
 */
import {
  buildQuoteMessage as buildSharedQuoteMessage,
  buildWhatsappUrl,
  estimateQuote,
  formatPEN,
  resolveTier,
  retailPriceCents,
  sortTiers,
  type PriceTier,
} from "@fa/shared";

export type { PriceTier };

export interface Estimate {
  unitCents: number;
  totalCents: number;
  savingsCents: number;
}

const safeQuantity = (qty: number): number => Math.max(1, Math.floor(qty));

/** Índice del tramo (ordenado por cantidad) que aplica a `qty`. */
export function tierIndexFor(tiers: readonly PriceTier[], qty: number): number {
  const tier = resolveTier(tiers, safeQuantity(qty));
  if (!tier) return 0;
  return Math.max(0, sortTiers(tiers).findIndex((t) => t.minQty === tier.minQty));
}

/** Tramo que aplica a `qty`. */
export function tierFor(tiers: readonly PriceTier[], qty: number): PriceTier {
  const tier = resolveTier(tiers, safeQuantity(qty)) ?? sortTiers(tiers)[0];
  if (!tier) throw new Error("tierFor: se requiere al menos un tramo");
  return tier;
}

/** Unitario, total y ahorro frente al precio por menor. */
export function estimate(tiers: readonly PriceTier[], qty: number): Estimate {
  const { unitPriceCents } = tierFor(tiers, qty);
  const quantity = safeQuantity(qty);
  const base = retailPriceCents(tiers) ?? unitPriceCents;
  return {
    unitCents: unitPriceCents,
    totalCents: unitPriceCents * quantity,
    savingsCents: Math.max(0, (base - unitPriceCents) * quantity),
  };
}

/** 2500 -> "S/ 25"; 2550 -> "S/ 25.50". */
export function formatSoles(cents: number): string {
  return formatPEN(cents).replace(/\.00$/, "");
}

export interface QuoteMessageInput {
  productName: string;
  qty: number;
  unitCents: number;
  totalCents: number;
}

const TEASER_TEMPLATE = "Hola F&A, quiero cotizar:";

/** Mensaje de WhatsApp (formato compartido) para una sola prenda. */
export function buildQuoteMessage(input: QuoteMessageInput): string {
  const quote = estimateQuote([
    {
      kind: "product",
      productId: 0,
      name: input.productName,
      quantity: safeQuantity(input.qty),
      tiers: [{ minQty: 1, unitPriceCents: input.unitCents }],
    },
  ]);
  return buildSharedQuoteMessage({ quote }, { messageTemplate: TEASER_TEMPLATE });
}

/** Enlace wa.me con el texto codificado. */
export function buildWhatsAppUrl(number: string, message: string): string {
  return buildWhatsappUrl(number, message);
}
