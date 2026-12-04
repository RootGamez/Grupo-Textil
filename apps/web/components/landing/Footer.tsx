import { siteConfig } from "@/lib/siteConfig";

const FOOT_LINK = "inline-flex min-h-11 items-center text-[#e3f2fc] no-underline hover:text-white";
const LINKS = [...siteConfig.navLinks, { label: "Catálogo", href: "/catalogo/" }];

export function Footer() {
  return (
    <footer className="tx-deep pb-[calc(76px+env(safe-area-inset-bottom))] text-[#e3f2fc] md:pb-0">
      <div className="container-fa grid gap-5 py-8 text-[15px] md:grid-cols-[1.3fr_1fr_1fr]">
        <div className="flex items-start gap-3">
          <img src={siteConfig.media.logoSmallWebp} alt="" width={56} height={56} className="size-14 rounded-full bg-white" />
          <div>
            <b className="block font-head text-[20px] font-extrabold uppercase tracking-[.05em] text-white">{siteConfig.fullName}</b>
            <p className="m-0 mt-1">{siteConfig.tagline}</p>
          </div>
        </div>

        <nav aria-label="Pie de página">
          <b className="mb-1.5 block font-head text-[14px] uppercase tracking-[.14em] text-white">Secciones</b>
          <ul className="m-0 grid list-none gap-0.5 p-0">
            {LINKS.map((l) => (
              <li key={l.href}>
                <a href={l.href} className={FOOT_LINK}>
                  {l.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div>
          <b className="mb-1.5 block font-head text-[14px] uppercase tracking-[.14em] text-white">Contacto</b>
          <p className="m-0">
            <a href={siteConfig.phoneHref} className={FOOT_LINK}>
              {siteConfig.phone}
            </a>
          </p>
          <p className="m-0">Pisco y San Clemente, Ica</p>
          <p className="m-0">RUC {siteConfig.ruc}</p>
        </div>
      </div>
      <div className="border-t border-dashed border-white/40">
        <p className="container-fa m-0 py-4 text-[13px] text-[#cfeafb]">
          © {new Date().getFullYear()} {siteConfig.fullName}. Todos los derechos reservados.
        </p>
      </div>
    </footer>
  );
}
