import { WovenButton } from "@/components/fabric/WovenButton";
import { siteConfig } from "@/lib/siteConfig";
import { Appear, Stagger, StaggerItem } from "@/components/motion/Appear";
import { PRODUCTS, PRODUCTS_NOTE } from "@/lib/landingContent";
import { WhatsAppIcon } from "@/components/fabric/icons";
import { CatalogLink } from "./CatalogLink";
import { Icon } from "./Icon";

export function Products() {
  return (
    <section
      id="productos"
      aria-labelledby="productos-title"
      className="tx-blanca border-y-2 border-dashed border-[#3aaee8]/40 py-12 md:py-16"
    >
      <div className="container-fa">
        <Appear as="header" className="mb-6 max-w-2xl">
          <p className="m-0 font-head text-[14px] font-bold uppercase tracking-[.16em] text-[var(--blue-d)]">04 · Productos</p>
          <h2 id="productos-title" className="m-0 font-head text-[34px] font-extrabold uppercase leading-none text-[var(--navy)] md:text-[48px]">
            Ropa lista para vestir
          </h2>
          <p className="mt-3 text-[17px] text-[var(--ink)]">
            Prendas para el colegio, el deporte y el día a día. Mira el catálogo completo con precios por cantidad.
          </p>
        </Appear>

        <Stagger as="ul" className="m-0 grid list-none grid-cols-2 gap-3 p-0 md:grid-cols-3 md:gap-4">
          {PRODUCTS.map((p) => (
            <StaggerItem key={p.id}>
              <a
                href="/catalogo/"
                className={`cosido relieve flex h-full min-h-[132px] flex-col justify-between gap-6 p-4 no-underline transition-transform duration-200 hover:-translate-y-0.5 md:min-h-[150px] md:p-5 ${p.fabric} ${
                  p.light ? "text-[var(--navy)]" : "text-white"
                }`}
                style={{ ["--r" as string]: "12px", ["--thread" as string]: p.light ? "rgba(10,106,168,.5)" : "rgba(255,255,255,.75)" }}
              >
                <span className={`grid size-11 place-items-center rounded-full ${p.light ? "bg-white/85" : "bg-white/25"}`}>
                  <Icon name={p.icon} />
                </span>
                <span className="font-head text-[20px] font-extrabold uppercase leading-[1.05] md:text-[24px]">{p.title}</span>
              </a>
            </StaggerItem>
          ))}
        </Stagger>

        <p className="mt-4 text-[15px] text-[var(--ink)]">{PRODUCTS_NOTE}</p>

        <Appear className="mt-5 flex flex-col gap-3 min-[480px]:flex-row">
          <CatalogLink className="min-[480px]:min-w-[200px]">Ver el catálogo</CatalogLink>
          <WovenButton href={siteConfig.whatsapp.url} external variant="blanca">
            <WhatsAppIcon /> ¿No lo ves? Escríbenos
          </WovenButton>
        </Appear>
      </div>
    </section>
  );
}
