import type { Metadata } from "next";
import { CatalogShell } from "@/components/catalog/CatalogShell";
import { QuoteView } from "@/components/quote/QuoteView";

export const metadata: Metadata = {
  title: "Mi cotización",
  description: "Revisa tu cotización aproximada y envíala por WhatsApp a F&A Grupo Textil.",
  alternates: { canonical: "/cotizacion/" },
  robots: { index: false, follow: true },
};

export default function CotizacionPage() {
  return (
    <CatalogShell>
      <QuoteView />
    </CatalogShell>
  );
}
