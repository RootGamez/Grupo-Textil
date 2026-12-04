import { WhatsAppIcon } from "@/components/fabric/icons";
import { WovenButton } from "@/components/fabric/WovenButton";
import { ActiveNavLinks } from "@/components/motion/ActiveNavLinks";
import { siteConfig } from "@/lib/siteConfig";
import { CatalogLink } from "./CatalogLink";

export function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b-2 border-dashed border-[#3aaee8]/45 bg-white/95 shadow-[0_1px_2px_rgba(15,23,32,.06)] backdrop-blur">
      <div className="container-fa flex items-center justify-between gap-3 py-2">
        <a href="#inicio" className="flex min-h-11 items-center gap-2.5 text-[var(--navy)] no-underline" aria-label="F&A Grupo Textil, inicio">
          <img src={siteConfig.media.logoSmallWebp} alt="" width={44} height={44} className="size-11 rounded-full" />
          <span className="leading-none">
            <strong className="block font-head text-[18px] font-extrabold uppercase tracking-[.05em] min-[400px]:text-[20px]">F&amp;A Grupo Textil</strong>
            <small className="hidden font-head text-[12px] uppercase tracking-[.16em] text-[var(--muted)] min-[400px]:block">
              Pisco · Ica
            </small>
          </span>
        </a>

        <nav aria-label="Principal" className="hidden items-center gap-0.5 xl:flex">
          <ActiveNavLinks links={siteConfig.navLinks} />
        </nav>

        <div className="flex items-center gap-2">
          <CatalogLink mini>Catálogo</CatalogLink>
          {/* En móvil, WhatsApp vive en la barra inferior; aquí solo cabe el catálogo. */}
          <span className="hidden md:block">
            <WovenButton href={siteConfig.whatsapp.url} external variant="blanca" mini>
              <WhatsAppIcon /> WhatsApp
            </WovenButton>
          </span>
        </div>
      </div>
    </header>
  );
}
