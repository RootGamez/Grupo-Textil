// Temporal: migrar a @fa/shared cuando el dominio esté listo.
// Cotización por tramos de cantidad. Todo el dinero va en CÉNTIMOS enteros.

export interface PriceTier {
  /** Cantidad mínima (inclusive) para que aplique este precio. */
  minQty: number;
  /** Precio por prenda en céntimos de sol. */
  unitCents: number;
}

export interface Estimate {
  unitCents: number;
  totalCents: number;
  savingsCents: number;
}

const byMinQty = (tiers: readonly PriceTier[]): PriceTier[] =>
  [...tiers].sort((a, b) => a.minQty - b.minQty);

/** Índice del tramo (ordenado por cantidad) que aplica a `qty`. */
export function tierIndexFor(tiers: readonly PriceTier[], qty: number): number {
  const sorted = byMinQty(tiers);
  let idx = 0;
  sorted.forEach((t, i) => {
    if (qty >= t.minQty) idx = i;
  });
  return idx;
}

/** Tramo que aplica a `qty`. */
export function tierFor(tiers: readonly PriceTier[], qty: number): PriceTier {
  const sorted = byMinQty(tiers);
  const tier = sorted[tierIndexFor(tiers, qty)];
  if (!tier) throw new Error("tierFor: se requiere al menos un tramo");
  return tier;
}

/** Unitario, total y ahorro frente al precio del primer tramo. */
export function estimate(tiers: readonly PriceTier[], qty: number): Estimate {
  const base = byMinQty(tiers)[0];
  if (!base) throw new Error("estimate: se requiere al menos un tramo");
  const safeQty = Math.max(1, Math.floor(qty));
  const { unitCents } = tierFor(tiers, safeQty);
  return {
    unitCents,
    totalCents: unitCents * safeQty,
    savingsCents: Math.max(0, (base.unitCents - unitCents) * safeQty),
  };
}

/** 2500 -> "S/ 25"; 2550 -> "S/ 25.50" (formato es-PE). */
export function formatSoles(cents: number): string {
  const hasDecimals = cents % 100 !== 0;
  const value = (cents / 100).toLocaleString("es-PE", {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  });
  return `S/ ${value}`;
}

export interface QuoteMessageInput {
  productName: string;
  qty: number;
  unitCents: number;
  totalCents: number;
}

/** Mensaje de WhatsApp con precio aproximado. */
export function buildQuoteMessage(input: QuoteMessageInput): string {
  return [
    "Hola F&A, quiero cotizar:",
    `• ${input.qty} × ${input.productName} a ${formatSoles(input.unitCents)} c/u`,
    `Precio aproximado total: ${formatSoles(input.totalCents)}`,
    "¿Me confirman precio final y tiempo de entrega?",
  ].join("\n");
}

/** Enlace wa.me con el texto codificado. */
export function buildWhatsAppUrl(number: string, message: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
