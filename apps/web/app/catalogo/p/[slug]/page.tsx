import type { Metadata } from "next";
import { CatalogShell } from "@/components/catalog/CatalogShell";
import { ProductDetailView } from "@/components/catalog/ProductDetailView";

/**
 * Export estático: solo se genera la página "molde" /catalogo/p/_/. El Worker
 * (worker.ts) la sirve para cualquier slug, le inyecta el Open Graph real del
 * producto y el cliente lee el slug de la URL (useRouteSlug) para cargar el detalle.
 */
export const dynamicParams = false;

export function generateStaticParams(): { slug: string }[] {
  return [{ slug: "_" }];
}

export const metadata: Metadata = {
  title: "Producto",
  description: "Mira el precio por cantidad y agrega este producto a tu cotización.",
};

export default function ProductoPage() {
  return (
    <CatalogShell>
      <ProductDetailView />
    </CatalogShell>
  );
}
