import type { Metadata } from "next";
import { CatalogShell } from "@/components/catalog/CatalogShell";
import { ServiceDetailView } from "@/components/catalog/ServiceDetailView";

/** Igual que /catalogo/p/_/: página molde que el Worker sirve para cualquier slug. */
export const dynamicParams = false;

export function generateStaticParams(): { slug: string }[] {
  return [{ slug: "_" }];
}

export const metadata: Metadata = {
  title: "Servicio",
  description: "Elige las opciones y agrega este servicio a tu cotización.",
};

export default function ServicioPage() {
  return (
    <CatalogShell>
      <ServiceDetailView />
    </CatalogShell>
  );
}
