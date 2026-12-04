import { WovenButton } from "@/components/fabric/WovenButton";
import { Appear, Stagger, StaggerItem } from "@/components/motion/Appear";
import { SERVICES, type ServiceItem } from "@/lib/landingContent";
import { siteConfig } from "@/lib/siteConfig";
import { CatalogLink } from "./CatalogLink";
import { Icon } from "./Icon";

const CARD_CLASS = "cosido relieve lift flex h-full gap-4 border border-[var(--line)] bg-white p-4 md:p-5";
const CARD_STYLE = { ["--r" as string]: "12px", ["--thread" as string]: "rgba(10,106,168,.35)" };

function ServiceBody({ service }: { service: ServiceItem }) {
  return (
    <>
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[#cfeafb] text-[var(--navy)]">
        <Icon name={service.icon} />
      </span>
      <div className="min-w-0">
        <h3 className="m-0 font-head text-[21px] font-extrabold uppercase leading-[1.05] text-[var(--navy)]">{service.title}</h3>
        <p className="mt-1.5 text-[15px] leading-snug text-[var(--ink)]">{service.blurb}</p>
        {service.href && (
          <span className="mt-2 inline-block font-head text-[15px] font-bold uppercase tracking-[.08em] text-[var(--blue-d)]">
            Ver detalle →
          </span>
        )}
      </div>
    </>
  );
}

export function Services() {
  return (
    <section id="servicios" aria-labelledby="servicios-title" className="container-fa py-12 md:py-16">
      <Appear as="header" className="mb-6 max-w-2xl">
        <p className="m-0 font-head text-[14px] font-bold uppercase tracking-[.16em] text-[var(--blue-d)]">02 · Servicios</p>
        <h2 id="servicios-title" className="m-0 font-head text-[34px] font-extrabold uppercase leading-none text-[var(--navy)] md:text-[48px]">
          Del diseño a la prenda terminada
        </h2>
        <p className="mt-3 text-[17px] text-[var(--ink)]">
          Nos especializamos en el diseño, confección y personalización de prendas, haciendo realidad las ideas y los
          proyectos de nuestros clientes.
        </p>
      </Appear>

      <Stagger as="ul" className="m-0 grid list-none grid-cols-1 gap-3 p-0 min-[560px]:grid-cols-2 lg:grid-cols-3 lg:gap-4">
        {SERVICES.map((s) => (
          <StaggerItem key={s.id}>
            {s.href ? (
              <a href={s.href} className={`${CARD_CLASS} no-underline`} style={CARD_STYLE}>
                <ServiceBody service={s} />
              </a>
            ) : (
              <div className={CARD_CLASS} style={CARD_STYLE}>
                <ServiceBody service={s} />
              </div>
            )}
          </StaggerItem>
        ))}
      </Stagger>

      <Appear className="mt-6 flex flex-col gap-3 min-[480px]:flex-row">
        <CatalogLink className="min-[480px]:min-w-[200px]">Ver el catálogo</CatalogLink>
        <WovenButton href={siteConfig.whatsapp.url} external variant="blanca">
          Cotizar un servicio
        </WovenButton>
      </Appear>
    </section>
  );
}
