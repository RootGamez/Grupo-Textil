import type { Metadata } from "next";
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

// Placeholder: el catálogo se rearma sobre components/menu y lib/menuData en la siguiente ola.
export default function CatalogoPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6 text-center">
      <h1 className="font-display text-3xl tracking-wide text-ink">Catálogo — en construcción</h1>
    </main>
  );
}
