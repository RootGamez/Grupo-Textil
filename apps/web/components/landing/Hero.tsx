import { WhatsAppIcon } from "@/components/fabric/icons";
import { WovenButton } from "@/components/fabric/WovenButton";
import { CatalogLink } from "./CatalogLink";
import { Appear } from "@/components/motion/Appear";
import { Parallax } from "@/components/motion/Parallax";
import { siteConfig } from "@/lib/siteConfig";

const HIGHLIGHTS = ["Uniformes escolares y deportivos", "Bordado, estampado y sublimado", "Prendas a medida"] as const;

export function Hero() {
  return (
    <section id="inicio" aria-labelledby="hero-title" className="tx-blanca overflow-hidden border-b-2 border-dashed border-[#3aaee8]/45 text-[var(--ink)]">
      <div className="container-fa grid items-center gap-8 pb-10 pt-8 md:grid-cols-[1.1fr_.9fr] md:gap-10 md:pb-16 md:pt-20">
        <Appear exitOnly>
          <p style={{ ["--d" as string]: "0ms" }} className="enter mb-3 inline-flex flex-wrap items-center gap-x-2 gap-y-1 font-head text-[14px] font-bold uppercase tracking-[.14em] text-[var(--blue-d)]">
            <span>Empresa familiar</span>
            <span aria-hidden="true">·</span>
            <span>Más de 20 años</span>
            <span aria-hidden="true">·</span>
            <span>Pisco, Ica</span>
          </p>
          <h1
            id="hero-title"
            style={{ ["--d" as string]: "90ms" }}
            className="enter m-0 mb-4 font-head text-[44px] font-extrabold uppercase leading-[.95] text-[var(--navy)] min-[400px]:text-[52px] md:text-[76px]"
          >
            Tú imaginas,
            <br />
            nosotros lo <span className="text-[var(--blue-d)]">hacemos realidad</span>
          </h1>
          <p style={{ ["--d" as string]: "190ms" }} className="enter mb-5 max-w-[46ch] text-[17px] leading-relaxed text-[var(--ink)] md:text-lg">
            Diseñamos, confeccionamos y personalizamos prendas con dedicación y cariño por cada detalle. Una historia
            familiar que sigue vistiendo nuevas generaciones.
          </p>

          <div style={{ ["--d" as string]: "280ms" }} className="enter flex flex-col gap-3 min-[480px]:flex-row">
            <CatalogLink className="min-[480px]:min-w-[200px]">Ver catálogo</CatalogLink>
            <WovenButton href={siteConfig.whatsapp.url} external variant="blanca">
              <WhatsAppIcon /> Cotizar por WhatsApp
            </WovenButton>
          </div>

          <ul style={{ ["--d" as string]: "370ms" }} className="enter m-0 mt-6 flex list-none flex-wrap gap-2 p-0">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="rounded-full border-2 border-dashed border-[var(--navy)]/60 bg-white px-3 py-1.5 text-[14px] font-semibold text-[var(--navy)]">
                {item}
              </li>
            ))}
          </ul>
        </Appear>

        <Parallax className="relative mx-auto w-full max-w-[460px] pb-6">
          <figure
            className="enter cosido relieve m-0 rotate-[1.5deg] overflow-hidden border border-[var(--line)] bg-white p-2"
            style={{ ["--r" as string]: "14px", ["--si" as string]: "6px", ["--thread" as string]: "rgba(10,106,168,.5)", ["--d" as string]: "200ms" }}
          >
            <img
              src="/img/taller-uniforme.jpg"
              alt="Costurera trabajando con uniforme azul en una máquina de coser"
              width={1400}
              height={933}
              className="aspect-[4/3] w-full rounded-lg object-cover"
              fetchPriority="high"
            />
          </figure>
          <img
            src={siteConfig.media.logoWebp}
            alt="Logo de F&A Grupo Textil"
            width={720}
            height={720}
            style={{ ["--d" as string]: "650ms" }}
            className="enter-pop absolute bottom-0 left-0 size-[128px] rounded-full bg-white shadow-[0_8px_22px_rgba(4,34,63,.35)] ring-4 ring-white min-[480px]:size-[150px] md:-left-8 md:size-[180px]"
          />
        </Parallax>
      </div>
    </section>
  );
}
