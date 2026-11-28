import { retailPriceCents, type PriceTier } from '@fa/shared';

/** Precios derivados de las escalas para tarjetas de catálogo ("desde S/ …"). */
export function cardPrices(tiers: readonly PriceTier[]): {
  retailPriceCents: number | null;
  fromPriceCents: number | null;
} {
  return {
    retailPriceCents: retailPriceCents(tiers),
    fromPriceCents: tiers.length === 0 ? null : Math.min(...tiers.map((tier) => tier.unitPriceCents)),
  };
}
