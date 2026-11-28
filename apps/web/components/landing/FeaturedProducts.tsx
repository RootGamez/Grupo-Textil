import { HangTag } from "@/components/fabric/HangTag";
import { TierRuler } from "@/components/fabric/TierRuler";
import { tierIndexFor } from "@/lib/quoteEstimate";
import { SAMPLE_PRODUCTS } from "@/lib/sampleProducts";

/** Cantidad de ejemplo que se circula en cada regla. */
const HIGHLIGHT_QTY = 12;

export function FeaturedProducts() {
  return (
    <section id="productos" aria-labelledby="productos-title" className="container-fa pb-8">
      <h2 id="productos-title" className="sec-title">
        Destacados <small>más llevas, menos pagas</small>
      </h2>
      <ul className="m-0 grid list-none grid-cols-1 gap-5 p-0 md:grid-cols-2 lg:grid-cols-3">
        {SAMPLE_PRODUCTS.map((p) => (
          <li key={p.id}>
            <HangTag name={p.name} subtitle={p.detail}>
              <TierRuler tiers={p.tiers} activeIndex={tierIndexFor(p.tiers, HIGHLIGHT_QTY)} label={`Precio por cantidad de ${p.name}`} />
            </HangTag>
          </li>
        ))}
      </ul>
      <p className="nota">
        Precios de ejemplo, por prenda y aproximados. Te confirmamos el precio final por WhatsApp.
      </p>
    </section>
  );
}
