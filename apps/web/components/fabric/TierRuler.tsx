import { formatSoles, type PriceTier } from "@/lib/quoteEstimate";

interface TierRulerProps {
  tiers: readonly PriceTier[];
  /** Índice del tramo activo (circulado a mano). */
  activeIndex: number;
  label?: string;
}

/** Regla de sastre con los tramos de precio por cantidad. */
export function TierRuler({ tiers, activeIndex, label = "Precio por cantidad" }: TierRulerProps) {
  return (
    <div
      className="regla"
      role="list"
      aria-label={label}
      style={{ gridTemplateColumns: `repeat(${tiers.length}, 1fr)` }}
    >
      {tiers.map((tier, i) => {
        const next = tiers[i + 1];
        const range = next ? `${tier.minQty}–${next.minQty - 1}` : `${tier.minQty}+`;
        const active = i === activeIndex;
        return (
          <div key={tier.minQty} role="listitem" className={active ? "on" : undefined} aria-current={active || undefined}>
            {range} u.
            <b>{formatSoles(tier.unitPriceCents)}</b>
          </div>
        );
      })}
    </div>
  );
}
