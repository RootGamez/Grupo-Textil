import type { Metadata } from "next";
import { CatalogShell } from "@/components/catalog/CatalogShell";
import { CatalogView } from "@/components/catalog/CatalogView";
import { siteConfig } from "@/lib/siteConfig";

const PAGE_DESCRIPTION = `Catálogo de ${siteConfig.fullName}: ropa, bordado y sublimado. Cotiza por WhatsApp.`;

// El layout raíz aplica el template `%s | F&A Grupo Textil`.
export const metadata: Metadata = {
  title: "Catálogo",
  description: PAGE_DESCRIPTION,
  alternates: { canonical: "/catalogo/" },
  openGraph: {
    type: "website",
    locale: "es_PE",
    url: `${siteConfig.url}/catalogo/`,
    siteName: siteConfig.fullName,
    title: `Catálogo | ${siteConfig.fullName}`,
    description: PAGE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: `Catálogo | ${siteConfig.fullName}`,
    description: PAGE_DESCRIPTION,
  },
};

export default function CatalogoPage() {
  return (
    <CatalogShell>
      <CatalogView />
    </CatalogShell>
  );
}
