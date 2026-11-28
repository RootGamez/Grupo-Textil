import { WhatsAppIcon } from "@/components/fabric/icons";
import { WovenButton } from "@/components/fabric/WovenButton";
import { siteConfig } from "@/lib/siteConfig";

const TAPE_MARKS = [0, 5, 10, 15, 20, 25, 30] as const;

export function Hero() {
  return (
    <section id="inicio" aria-labelledby="hero-title" className="tx-drill picado-b on-dark overflow-hidden text-white">
      <div className="container-fa relative pb-3.5 pt-6 md:pb-8 md:pt-12">
        <p
          className="hand absolute right-4 top-5 rotate-6 text-[22px] leading-none text-white/90 md:right-8 md:top-12 md:text-[30px]"
          aria-hidden="true"
        >
          precio según
          <br />
          cantidad ↓
        </p>
        <h1
          id="hero-title"
          className="m-0 mb-2.5 font-head text-[46px] font-extrabold uppercase leading-[.9] md:text-[84px]"
          style={{ textShadow: "0 2px 0 rgba(0,0,0,.25)" }}
        >
          A tu medida,
          <br />
          <span className="text-tape">de 1 a 500</span>
          <br />
          prendas
        </h1>
        <p className="mb-3 max-w-[32ch] text-base text-[#d5e4f2] md:max-w-[44ch] md:text-lg">
          Taller familiar que fabrica, borda y estampa en Pisco. Te cotizamos con el precio por cantidad que te toca.
        </p>
        <div className="md:max-w-[360px]">
          <WovenButton href={siteConfig.whatsapp.url} external block>
            <WhatsAppIcon />
            Cotiza por WhatsApp
          </WovenButton>
        </div>
        <div className="cinta" aria-hidden="true">
          {TAPE_MARKS.map((n, i) => (
            <span key={n} style={{ left: `${30 + i * 50}px` }}>
              {n}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
