"use client";

import { WovenButton } from "@/components/fabric/WovenButton";
import { useQuote } from "@/lib/quote";

/** Botón "Mi cotización" con el contador de unidades. */
export function QuoteLink() {
  const { count, hydrated } = useQuote();
  const showCount = hydrated && count > 0;
  return (
    <WovenButton href="/cotizacion/" mini variant="blanca">
      Mi cotización
      {showCount && (
        <span className="cat-badge" aria-label={`${count} ${count === 1 ? "unidad" : "unidades"}`}>
          {count}
        </span>
      )}
    </WovenButton>
  );
}
