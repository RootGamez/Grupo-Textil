import { WhatsAppIcon } from "@/components/fabric/icons";
import { WovenButton } from "@/components/fabric/WovenButton";
import { STEPS, STEPS_NOTE } from "@/lib/landingContent";
import { siteConfig } from "@/lib/siteConfig";

export function Steps() {
  return (
    <section id="proceso" aria-labelledby="pasos-title" className="tx-deep text-white">
      <div className="container-fa py-12 md:py-16">
        <p className="m-0 font-head text-[14px] font-bold uppercase tracking-[.16em] text-[#cfeafb]">Proceso de atención</p>
        <h2 id="pasos-title" className="m-0 mb-2 font-head text-[34px] font-extrabold uppercase leading-none md:text-[48px]">
          Cómo hacer tu pedido
        </h2>
        <p className="mb-6 max-w-2xl text-[17px] text-[#e3f2fc]">
          Para brindarte una atención ordenada y realizar tu trabajo de manera adecuada, seguimos estos 5 pasos.
        </p>

        <ol className="m-0 grid list-none gap-3 p-0 md:grid-cols-3 lg:grid-cols-5 lg:gap-4">
          {STEPS.map((s) => (
            <li
              key={s.n}
              className="cosido flex gap-4 bg-white/10 p-4 md:flex-col md:p-5"
              style={{ ["--r" as string]: "12px", ["--thread" as string]: "rgba(255,255,255,.7)" }}
            >
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white font-head text-[26px] font-extrabold text-[var(--navy)]">
                {s.n}
              </span>
              <div>
                <h3 className="m-0 font-head text-[21px] font-extrabold uppercase leading-[1.05]">{s.title}</h3>
                <p className="mt-1.5 text-[15px] leading-snug text-[#e3f2fc]">{s.text}</p>
              </div>
            </li>
          ))}
        </ol>

        <p className="mt-5 rounded-lg border-2 border-dashed border-white/60 bg-white/10 px-4 py-3 text-[16px] font-semibold text-white">
          <span className="font-head uppercase tracking-[.1em]">Importante: </span>
          {STEPS_NOTE}
        </p>

        <div className="mt-6 md:max-w-[340px]">
          <WovenButton href={siteConfig.whatsapp.url} external variant="blanca" block>
            <WhatsAppIcon /> Empezar mi pedido
          </WovenButton>
        </div>
      </div>
    </section>
  );
}
