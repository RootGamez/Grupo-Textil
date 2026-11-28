"use client";

import { useState } from "react";
import { formatPEN, nextTier, QUOTE_DISCLAIMER, sortTiers, type MediaItem, type PriceTier } from "@fa/shared";
import { ItemVisual } from "@/components/catalog/ItemVisual";
import { TierRuler } from "@/components/fabric/TierRuler";
import { formatSoles, tierIndexFor } from "@/lib/quoteEstimate";

export function Breadcrumb({ category }: { category: string }) {
  return (
    <nav aria-label="Ruta" className="cat-crumbs">
      <a href="/catalogo/">Catálogo</a>
      <span aria-hidden="true"> / </span>
      <span>{category}</span>
    </nav>
  );
}

interface GalleryProps {
  media: readonly MediaItem[];
  name: string;
  categoryId: number;
}

/** Foto principal + miniaturas; sin fotos, retazo de tela de la categoría. */
export function Gallery({ media, name, categoryId }: GalleryProps) {
  const images = [...media].filter((item) => item.type === "image").sort((a, b) => a.displayOrder - b.displayOrder);
  const [index, setIndex] = useState(0);
  const current = images[Math.min(index, Math.max(0, images.length - 1))];

  return (
    <div className="cat-gallery">
      <ItemVisual key={current?.r2Key ?? "none"} imageKey={current?.r2Key ?? null} alt={name} categoryId={categoryId} className="cat-visual-lg" />
      {images.length > 1 && (
        <ul className="cat-thumbs">
          {images.map((image, i) => (
            <li key={image.id}>
              <button type="button" aria-label={`Ver foto ${i + 1} de ${images.length}`} aria-pressed={i === index} onClick={() => setIndex(i)}>
                <ItemVisual imageKey={image.r2Key} alt="" categoryId={categoryId} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface TiersBlockProps {
  tiers: readonly PriceTier[];
  /** Cantidad total que decide la escala (la ya cotizada + la que se está eligiendo). */
  totalQty: number;
  label: string;
}

/** Regla de precios + pista de la siguiente escala ("más llevas, menos pagas"). */
export function TiersBlock({ tiers, totalQty, label }: TiersBlockProps) {
  if (tiers.length === 0) {
    return <p className="nota">Precio a confirmar: te lo damos por WhatsApp según lo que necesites.</p>;
  }
  const sorted = sortTiers(tiers);
  const next = nextTier(sorted, totalQty);
  return (
    <>
      <TierRuler tiers={sorted} activeIndex={tierIndexFor(sorted, totalQty)} label={label} />
      {next ? (
        <p className="cat-hint" role="status">
          Lleva <b>{next.minQty}</b> y paga <b>{formatSoles(next.unitPriceCents)}</b> c/u
          {next.minQty - totalQty > 0 && <> (te {next.minQty - totalQty === 1 ? "falta 1" : `faltan ${next.minQty - totalQty}`})</>}.
        </p>
      ) : (
        <p className="cat-hint">Ya tienes el mejor precio por cantidad.</p>
      )}
    </>
  );
}

interface PriceSummaryProps {
  unitCents: number | null;
  quantity: number;
  /** Texto extra bajo el total (ej. desglose base + opciones). */
  detail?: string;
}

export function PriceSummary({ unitCents, quantity, detail }: PriceSummaryProps) {
  return (
    <div className="cat-summary" aria-live="polite">
      {unitCents === null ? (
        <p className="cat-summary-total">Precio a confirmar</p>
      ) : (
        <>
          <p className="cat-summary-total">
            {formatPEN(unitCents * quantity)} <small>aprox. por {quantity} {quantity === 1 ? "unidad" : "unidades"}</small>
          </p>
          <p className="ayuda m-0">
            {formatPEN(unitCents)} c/u{detail ? ` · ${detail}` : ""}
          </p>
        </>
      )}
      <p className="ayuda m-0">{QUOTE_DISCLAIMER}.</p>
    </div>
  );
}
