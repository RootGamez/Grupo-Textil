import { WovenButton } from "@/components/fabric/WovenButton";
import { siteConfig } from "@/lib/siteConfig";

const LINK_CLASS =
  "inline-flex min-h-11 items-center rounded px-3 font-head text-[16px] font-bold uppercase tracking-[.06em] text-[var(--ink)] no-underline transition-colors hover:bg-[#cfeafb]/60 hover:text-[var(--navy)]";

export function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b-2 border-dashed border-[#3aaee8]/45 bg-white/95 shadow-[0_1px_2px_rgba(15,23,32,.06)] backdrop-blur">
      <div className="container-fa flex items-center justify-between gap-3 py-2">
        <a href="#inicio" className="flex min-h-11 items-center gap-2.5 text-[var(--navy)] no-underline" aria-label="F&A Grupo Textil, inicio">
          <img src={siteConfig.media.logoSmallWebp} alt="" width={44} height={44} className="size-11 rounded-full" />
          <span className="leading-none">
            <strong className="block font-head text-[20px] font-extrabold uppercase tracking-[.05em]">F&amp;A Grupo Textil</strong>
            <small className="hidden font-head text-[12px] uppercase tracking-[.16em] text-[var(--muted)] min-[400px]:block">
              Pisco · Ica
            </small>
          </span>
        </a>

        <nav aria-label="Principal" className="hidden items-center gap-1 md:flex">
          {siteConfig.navLinks.map((link) => (
            <a key={link.href} href={link.href} className={LINK_CLASS}>
              {link.label}
            </a>
          ))}
          <a href="/catalogo/" className={LINK_CLASS}>
            Catálogo
          </a>
        </nav>

        <WovenButton href={siteConfig.whatsapp.url} external mini>
          Cotizar
        </WovenButton>
      </div>
    </header>
  );
}
