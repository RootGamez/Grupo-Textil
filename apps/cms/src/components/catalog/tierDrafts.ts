import { MAX_PRICE_TIERS, sortTiers, tiersError, type PriceTier } from '@fa/shared';

/** Fila editable de escala: los campos pueden estar vacíos mientras se escribe. */
export interface TierDraft {
  key: string;
  minQty: number | null;
  unitPriceCents: number | null;
}

let nextKey = 1;
export const newDraftKey = (): string => `tier-${nextKey++}`;

export function draftsFromTiers(tiers: readonly PriceTier[]): TierDraft[] {
  return sortTiers(tiers).map((tier) => ({ key: newDraftKey(), ...tier }));
}

/** Escalas completas (las filas a medio llenar no cuentan). */
export function tiersFromDrafts(drafts: readonly TierDraft[]): PriceTier[] {
  return drafts.flatMap((draft) =>
    draft.minQty !== null && draft.unitPriceCents !== null
      ? [{ minQty: draft.minQty, unitPriceCents: draft.unitPriceCents }]
      : [],
  );
}

/** Mensaje de error del set completo, incluida la fila a medio llenar, o null si se puede guardar. */
export function draftsError(drafts: readonly TierDraft[]): string | null {
  if (drafts.some((d) => (d.minQty === null) !== (d.unitPriceCents === null))) {
    return 'Completa la cantidad y el precio de cada escala, o quita la fila';
  }
  return tiersError(tiersFromDrafts(drafts));
}

/** Siguiente fila sugerida: duplica la última cantidad (1 → 6 → 12 → 24…). */
export function suggestedNextDraft(drafts: readonly TierDraft[]): TierDraft {
  const quantities = drafts.flatMap((d) => (d.minQty === null ? [] : [d.minQty]));
  const last = quantities.length === 0 ? 0 : Math.max(...quantities);
  const next = last === 0 ? 1 : last === 1 ? 6 : last * 2;
  return { key: newDraftKey(), minQty: next, unitPriceCents: null };
}

export const canAddTier = (drafts: readonly TierDraft[]): boolean => drafts.length < MAX_PRICE_TIERS;
