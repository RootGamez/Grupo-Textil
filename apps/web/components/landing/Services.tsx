import { WovenButton } from "@/components/fabric/WovenButton";
import { SERVICES } from "@/lib/landingContent";
import { siteConfig } from "@/lib/siteConfig";
import { Icon } from "./Icon";

export function Services() {
  return (
    <section id="servicios" aria-labelledby="servicios-title" className="container-fa py-12 md:py-16">
      <header className="mb-6 max-w-2xl">
        <p className="m-0 font-head text-[14px] font-bold uppercase tracking-[.16em] text-[var(--blue-d)]">Servicios</p>
        <h2 id="servicios-title" className="m-0 font-head text-[34px] font-extrabold uppercase leading-none text-[var(--navy)] md:text-[48px]">
          Del diseño a la prenda terminada
        </h2>
        <p className="mt-3 text-[17px] text-[var(--ink)]">
          Nos especializamos en el diseño, confección y personalización de prendas, haciendo realidad las ideas y los
          proyectos de nuestros clientes.
        </p>
      </header>

      <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 min-[560px]:grid-cols-2 lg:grid-cols-3 lg:gap-4">
        {SERVICES.map((s) => (
          <li
            key={s.id}
            className="cosido relieve flex gap-4 border border-[var(--line)] bg-white p-4 md:p-5"
            style={{ ["--r" as string]: "12px", ["--thread" as string]: "rgba(10,106,168,.35)" }}
          >
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[#cfeafb] text-[var(--navy)]">
              <Icon name={s.icon} />
            </span>
            <div className="min-w-0">
              <h3 className="m-0 font-head text-[21px] font-extrabold uppercase leading-[1.05] text-[var(--navy)]">{s.title}</h3>
              <p className="mt-1.5 text-[15px] leading-snug text-[var(--ink)]">{s.blurb}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-6 md:max-w-[340px]">
        <WovenButton href={siteConfig.whatsapp.url} external block>
          Cotizar un servicio
        </WovenButton>
      </div>
    </section>
  );
}
