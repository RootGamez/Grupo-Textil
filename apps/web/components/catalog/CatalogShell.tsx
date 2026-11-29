import Link from "next/link";
import type { ReactNode } from "react";
import { LogoPatch } from "@/components/fabric/LogoPatch";
import { QuoteLink } from "@/components/catalog/QuoteLink";
import { siteConfig } from "@/lib/siteConfig";

interface CatalogShellProps {
  children: ReactNode;
}

/** Marco común del catálogo: barra denim con costura, contenido y pie. */
export function CatalogShell({ children }: CatalogShellProps) {
  return (
    <div className="tx-blanca min-h-dvh">
      <header className="border-b-2 border-dashed border-[#3aaee8]/45 bg-white shadow-[0_1px_2px_rgba(15,23,32,.06)]">
        <div
          className="container-fa flex items-center justify-between gap-3 py-3 pb-[18px]"
          
        >
          <Link href="/" className="flex items-center gap-2.5 text-[var(--navy)] no-underline" aria-label={`${siteConfig.fullName}, inicio`}>
            <LogoPatch />
            <span>
              <strong className="block font-head text-[19px] font-extrabold uppercase leading-none tracking-[.06em]">
                F&amp;A Textil
              </strong>
              <small className="block font-head text-[12px] uppercase tracking-[.16em] text-[var(--muted)]">Catálogo</small>
            </span>
          </Link>
          <QuoteLink />
        </div>
      </header>
      <main className="container-fa py-6 pb-12">{children}</main>
      <footer className="tx-deep on-dark">
        <div className="container-fa py-5 text-[14px] text-[#cfe0f1]">
          <b className="font-head text-[18px] uppercase tracking-[.06em] text-white">{siteConfig.fullName}</b>
          <p className="m-0">Los precios del catálogo son aproximados y se confirman por WhatsApp.</p>
        </div>
      </footer>
    </div>
  );
}
