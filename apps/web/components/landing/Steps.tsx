import { WhatsAppIcon } from "@/components/fabric/icons";
import { WovenButton } from "@/components/fabric/WovenButton";
import { Appear, Stagger, StaggerItem } from "@/components/motion/Appear";
import { CatalogLink } from "./CatalogLink";
import { STEPS, STEPS_NOTE } from "@/lib/landingContent";
import { siteConfig } from "@/lib/siteConfig";

export function Steps() {
  return (
    <section id="proceso" aria-labelledby="pasos-title" className="tx-deep on-dark picado-tb my-2 py-6 text-white md:py-10">
      <div className="container-fa py-12 md:py-16">
        <p className="m-0 font-head text-[14px] font-bold uppercase tracking-[.16em] text-[#cfeafb]">05 · Proceso de atención</p>
        <h2 id="pasos-title" className="m-0 mb-2 font-head text-[34px] font-extrabold uppercase leading-none text-white md:text-[48px]">
          Cómo hacer tu pedido
        </h2>
        <p className="mb-6 max-w-2xl text-[17px] text-[#eaf5fd]">
          Para brindarte una atención ordenada y realizar tu trabajo de manera adecuada, seguimos estos 5 pasos.
        </p>

        <Stagger as="ol" className="m-0 grid list-none gap-3 p-0 md:grid-cols-3 lg:grid-cols-5 lg:gap-4">
          {STEPS.map((s) => (
            <StaggerItem
              key={s.n}
              className="cosido relieve flex gap-4 border border-[var(--line)] bg-white p-4 md:flex-col md:p-5"
              style={{ ["--r" as string]: "12px", ["--thread" as string]: "rgba(10,106,168,.45)" }}
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[var(--navy)] font-head text-[26px] font-extrabold text-white">
                {s.n}
              </span>
              <div>
                <h3 className="m-0 font-head text-[21px] font-extrabold uppercase leading-[1.05] text-[var(--navy)]">{s.title}</h3>
                <p className="mt-1.5 text-[15px] leading-snug text-[var(--ink)]">{s.text}</p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>

        <Appear as="p" className="mt-5 rounded-lg border-2 border-dashed border-[var(--navy)]/60 bg-white px-4 py-3 text-[16px] font-semibold text-[var(--ink)]">
          <span className="font-head uppercase tracking-[.1em] text-[var(--navy)]">Importante: </span>
          {STEPS_NOTE}
        </Appear>

        <div className="mt-6 flex flex-col gap-3 min-[480px]:flex-row">
          <CatalogLink variant="blanca">Armar mi cotización en el catálogo</CatalogLink>
          <WovenButton href={siteConfig.whatsapp.url} external variant="denim">
            <WhatsAppIcon /> Empezar por WhatsApp
          </WovenButton>
        </div>
      </div>
    </section>
  );
}
