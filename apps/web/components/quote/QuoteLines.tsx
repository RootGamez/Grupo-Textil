"use client";

import { formatPEN, type EstimatedQuoteLine } from "@fa/shared";
import { Cosido } from "@/components/fabric/Cosido";
import { clampQuantity, MAX_LINE_QUANTITY, type QuoteItem } from "@/lib/quoteStore";

interface QuoteLinesProps {
  items: readonly QuoteItem[];
  estimated: readonly EstimatedQuoteLine[];
  onQuantity: (key: string, quantity: number) => void;
  onRemove: (key: string) => void;
}

function lineDetail(item: QuoteItem): string {
  if (item.kind === "product") return item.variantLabel;
  const byGroup = new Map<string, string[]>();
  for (const option of item.options) {
    byGroup.set(option.groupName, [...(byGroup.get(option.groupName) ?? []), option.label]);
  }
  return [...byGroup].map(([group, labels]) => `${group}: ${labels.join(", ")}`).join(" · ");
}

export function QuoteLines({ items, estimated, onQuantity, onRemove }: QuoteLinesProps) {
  return (
    <ul className="cot-lines">
      {items.map((item, index) => {
        const line = estimated[index];
        const detail = lineDetail(item);
        return (
          <Cosido as="li" key={item.key} className="cot-line" thread="hilo-navy">
            <div className="cot-line-head">
              <div>
                <a href={`${item.kind === "product" ? "/catalogo/p/" : "/catalogo/s/"}${encodeURIComponent(item.slug)}/`} className="cot-line-name">
                  {item.name}
                </a>
                {detail && <p className="ayuda m-0">{detail}</p>}
              </div>
              <button type="button" className="cot-remove" onClick={() => onRemove(item.key)} aria-label={`Quitar ${item.name}${detail ? ` (${detail})` : ""}`}>
                Quitar
              </button>
            </div>
            <div className="cot-line-foot">
              <div className="cat-stepper cot-stepper" role="group" aria-label={`Cantidad de ${item.name}`}>
                <button type="button" className="cat-step" aria-label="Quitar una unidad" disabled={item.quantity <= 1} onClick={() => onQuantity(item.key, item.quantity - 1)}>
                  −
                </button>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={MAX_LINE_QUANTITY}
                  value={item.quantity}
                  aria-label={`Cantidad de ${item.name}`}
                  onChange={(event) => onQuantity(item.key, clampQuantity(Number(event.target.value)))}
                />
                <button type="button" className="cat-step" aria-label="Agregar una unidad" disabled={item.quantity >= MAX_LINE_QUANTITY} onClick={() => onQuantity(item.key, item.quantity + 1)}>
                  +
                </button>
              </div>
              <p className="cot-line-price">
                {line && line.unitPriceCents !== null && line.lineTotalCents !== null ? (
                  <>
                    <b>{formatPEN(line.lineTotalCents)}</b>
                    <small>
                      {formatPEN(line.unitPriceCents)} c/u
                      {line.tierQuantity > line.quantity ? ` · escala de ${line.tierQuantity} u.` : ""}
                    </small>
                  </>
                ) : (
                  <b className="cot-tbd">Precio a confirmar</b>
                )}
              </p>
            </div>
          </Cosido>
        );
      })}
    </ul>
  );
}
