import { WhatsAppIcon } from "@/components/fabric/icons";
import { WovenButton } from "@/components/fabric/WovenButton";
import { Appear, Stagger, StaggerItem } from "@/components/motion/Appear";
import { StitchDraw } from "@/components/motion/StitchDraw";
import {
  EMBROIDERY_BRIEF,
  EMBROIDERY_BRIEF_NOTE,
  EMBROIDERY_MATERIALS,
  EMBROIDERY_MATERIALS_NOTE,
  EMBROIDERY_SEGMENTS,
  EMBROIDERY_TECHNIQUES,
} from "@/lib/landingContent";
import { siteConfig } from "@/lib/siteConfig";
import { CatalogLink } from "./CatalogLink";
import { Icon } from "./Icon";

const CARD_STYLE = { ["--r" as string]: "12px", ["--thread" as string]: "rgba(10,106,168,.35)" };

function ChipList({ items }: { items: readonly string[] }) {
  return (
    <Stagger as="ul" className="m-0 flex list-none flex-wrap gap-2 p-0">
      {items.map((item) => (
        <StaggerItem key={item} from="pop">
          <span className="chip-hilo text-white">{item}</span>
        </StaggerItem>
      ))}
    </Stagger>
  );
}

export function Embroidery() {
  return (
    <section
      id="bordado"
      aria-labelledby="bordado-title"
      className="tx-denim on-dark picado-tb relative my-2 py-16 text-white md:py-24"
    >
      <div className="container-fa">
        <Appear as="header" className="mb-8 grid items-center gap-4 md:grid-cols-[1fr_auto] md:gap-10">
          <div className="max-w-2xl">
            <p className="m-0 font-head text-[14px] font-bold uppercase tracking-[.16em] text-[#cfeafb]">03 · Bordado computarizado</p>
            <h2 id="bordado-title" className="m-0 font-head text-[34px] font-extrabold uppercase leading-none md:text-[52px]">
              Tu diseño, bordado hilo a hilo
            </h2>
            <p className="mt-3 text-[17px] leading-relaxed text-[#eaf5fd]">
              Personalizamos prendas, uniformes, accesorios y artículos textiles con bordado computarizado: del logo de tu
              empresa al nombre de tu bebé.
            </p>
          </div>
          <StitchDraw className="hidden h-28 w-60 text-[#cfeafb] md:block" />
        </Appear>

        <h3 className="m-0 mb-3 font-head text-[22px] font-extrabold uppercase tracking-[.04em] text-[#cfeafb]">Para quién bordamos</h3>
        <Stagger as="ul" className="m-0 grid list-none grid-cols-1 gap-3 p-0 min-[560px]:grid-cols-2 lg:grid-cols-4 lg:gap-4">
          {EMBROIDERY_SEGMENTS.map((s) => (
            <StaggerItem key={s.id}>
              <article
                className="cosido relieve lift flex h-full flex-col gap-3 border border-[var(--line)] bg-white p-4 text-[var(--ink)] md:p-5"
                style={CARD_STYLE}
              >
                <span className="grid size-11 place-items-center rounded-full bg-[#cfeafb] text-[var(--navy)]">
                  <Icon name={s.icon} />
                </span>
                <h4 className="m-0 font-head text-[21px] font-extrabold uppercase leading-[1.05] text-[var(--navy)]">{s.title}</h4>
                <ul className="m-0 grid list-none gap-1 p-0 text-[15px] leading-snug">
                  {s.items.map((item) => (
                    <li key={item} className="flex gap-2">
                      <span aria-hidden="true" className="mt-[.55em] size-1.5 shrink-0 rounded-full bg-[var(--blue-d)]" />
                      {item}
                    </li>
                  ))}
                </ul>
              </article>
            </StaggerItem>
          ))}
          <StaggerItem>
            <div
              className="cosido lift flex h-full flex-col justify-between gap-4 border-2 border-dashed border-white/70 bg-white/10 p-4 md:p-5"
              style={{ ["--r" as string]: "12px", ["--thread" as string]: "rgba(255,255,255,.35)" }}
            >
              <div>
                <p className="hand m-0 -rotate-1 text-[28px] leading-none">¿Algo distinto?</p>
                <p className="mt-2 text-[16px] leading-snug text-[#eaf5fd]">
                  Hacemos diseños especiales por encargo. Cuéntanos tu idea y vemos cómo bordarla.
                </p>
              </div>
              <WovenButton href={siteConfig.whatsapp.url} external variant="blanca" block>
                <WhatsAppIcon /> Contarte mi idea
              </WovenButton>
            </div>
          </StaggerItem>
        </Stagger>

        <div className="mt-10 grid gap-8 md:grid-cols-2 md:gap-10">
          <div>
            <h3 className="m-0 mb-3 font-head text-[22px] font-extrabold uppercase tracking-[.04em] text-[#cfeafb]">Técnicas</h3>
            <ChipList items={EMBROIDERY_TECHNIQUES} />
          </div>
          <div>
            <h3 className="m-0 mb-3 font-head text-[22px] font-extrabold uppercase tracking-[.04em] text-[#cfeafb]">Telas que trabajamos</h3>
            <ChipList items={EMBROIDERY_MATERIALS} />
            <p className="mt-3 text-[15px] leading-snug text-[#eaf5fd]">{EMBROIDERY_MATERIALS_NOTE}</p>
          </div>
        </div>

        <Appear className="mt-10">
          <div
            className="cosido relieve grid gap-5 border border-[var(--line)] bg-white p-5 text-[var(--ink)] md:grid-cols-[1.1fr_1fr] md:items-center md:gap-8 md:p-7"
            style={{ ["--r" as string]: "14px", ["--thread" as string]: "rgba(10,106,168,.45)" }}
          >
            <div>
              <h3 className="m-0 font-head text-[28px] font-extrabold uppercase leading-none text-[var(--navy)] md:text-[34px]">
                Para cotizar tu bordado, ten a la mano
              </h3>
              <p className="mt-2 text-[16px] text-[var(--ink)]">{EMBROIDERY_BRIEF_NOTE}</p>
              <div className="mt-4 grid gap-2 md:max-w-[320px]">
                <WovenButton href={siteConfig.whatsapp.url} external block>
                  <WhatsAppIcon /> Cotizar mi bordado
                </WovenButton>
                <CatalogLink variant="hilo" block>
                  Ver prendas en el catálogo
                </CatalogLink>
              </div>
            </div>
            <ol className="m-0 grid list-none gap-2 p-0">
              {EMBROIDERY_BRIEF.map((item, i) => (
                <li key={item} className="flex items-center gap-3 text-[16px] font-semibold">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--navy)] font-head text-[17px] font-extrabold text-white">
                    {i + 1}
                  </span>
                  {item}
                </li>
              ))}
            </ol>
          </div>
        </Appear>
      </div>
    </section>
  );
}
