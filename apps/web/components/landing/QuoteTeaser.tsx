"use client";

import { useId, useMemo, useState } from "react";
import { Cosido } from "@/components/fabric/Cosido";
import { WhatsAppIcon } from "@/components/fabric/icons";
import { TapeRange } from "@/components/fabric/TapeRange";
import { TierRuler } from "@/components/fabric/TierRuler";
import { WovenButton } from "@/components/fabric/WovenButton";
import {
  buildQuoteMessage,
  buildWhatsAppUrl,
  estimate,
  formatSoles,
  tierIndexFor,
} from "@/lib/quoteEstimate";
import { SAMPLE_PRODUCTS } from "@/lib/sampleProducts";
import { siteConfig } from "@/lib/siteConfig";

const MIN_QTY = 1;
const MAX_QTY = 999;
const DEFAULT_QTY = 24;

const clampQty = (n: number): number =>
  Number.isFinite(n) ? Math.max(MIN_QTY, Math.min(MAX_QTY, Math.floor(n))) : MIN_QTY;

export function QuoteTeaser() {
  const uid = useId();
  const [productId, setProductId] = useState(SAMPLE_PRODUCTS[0]?.id ?? "");
  const [qty, setQty] = useState(DEFAULT_QTY);

  const product = SAMPLE_PRODUCTS.find((p) => p.id === productId) ?? SAMPLE_PRODUCTS[0];

  const result = useMemo(() => {
    if (!product) return null;
    const est = estimate(product.tiers, qty);
    const message = buildQuoteMessage({
      productName: product.name,
      qty,
      unitCents: est.unitCents,
      totalCents: est.totalCents,
    });
    return { est, message, tierIdx: tierIndexFor(product.tiers, qty) };
  }, [product, qty]);

  if (!product || !result) return null;
  const { est, message, tierIdx } = result;

  return (
    <section id="cotizador" aria-labelledby="cotizador-title" className="container-fa pb-8">
      <h2 id="cotizador-title" className="sec-title">
        Cotizador <small>mide tu pedido</small>
      </h2>
      <Cosido className="cotizador">
        <div className="grid gap-[18px] min-[640px]:grid-cols-2">
          <div className="campo">
            <label htmlFor={`${uid}-prod`}>Prenda</label>
            <Cosido className="bolsillo">
              <select id={`${uid}-prod`} value={productId} onChange={(e) => setProductId(e.target.value)}>
                {SAMPLE_PRODUCTS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Cosido>
          </div>
          <div className="campo">
            <label htmlFor={`${uid}-num`}>Cantidad</label>
            <Cosido className="bolsillo">
              <input
                id={`${uid}-num`}
                type="number"
                inputMode="numeric"
                min={MIN_QTY}
                max={MAX_QTY}
                value={qty}
                onChange={(e) => setQty(clampQty(Number(e.target.value)))}
              />
            </Cosido>
          </div>
        </div>

        <TapeRange
          id={`${uid}-cinta`}
          label="Desliza la cinta para cambiar la cantidad"
          value={qty}
          onChange={(v) => setQty(clampQty(v))}
        />

        <TierRuler tiers={product.tiers} activeIndex={tierIdx} label={`Precio por cantidad de ${product.name}`} />

        <div className="resultado" aria-live="polite">
          <div>
            <small>Por prenda</small>
            <b>{formatSoles(est.unitCents)}</b>
          </div>
          <div>
            <small>Total aprox.</small>
            <b>{formatSoles(est.totalCents)}</b>
          </div>
          <div className="ahorro">
            <small>Ahorras</small>
            <b>{formatSoles(est.savingsCents)}</b>
          </div>
        </div>

        <div className="grid gap-2">
          <div className="burbuja-head">
            <span>Mensaje que llega al WhatsApp</span>
          </div>
          <div className="burbuja">{message}</div>
        </div>

        <WovenButton href={buildWhatsAppUrl(siteConfig.whatsapp.number, message)} external block>
          <WhatsAppIcon />
          Enviar por WhatsApp
        </WovenButton>
        <p className="ayuda m-0">Precio aproximado con valores de ejemplo. Te confirmamos el final por WhatsApp.</p>
      </Cosido>
    </section>
  );
}
