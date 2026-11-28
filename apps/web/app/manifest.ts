import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/siteConfig";

// Genera manifest.webmanifest en build time (necesario con output: "export").
export const dynamic = "force-static";

// Mismos valores que `--color-brand-blue` / `--color-cream` de globals.css:
// el manifest es JSON puro y no puede leer variables CSS.
const THEME_COLOR = "#0a6aa8";
const BACKGROUND_COLOR = "#f2f9fe";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: siteConfig.fullName,
    short_name: "F&A Textil",
    description: siteConfig.description,
    lang: "es-PE",
    start_url: "/?source=pwa",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    theme_color: THEME_COLOR,
    background_color: BACKGROUND_COLOR,
    categories: ["shopping", "business"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    // Accesos directos al mantener pulsado el ícono de la app (Android).
    shortcuts: [
      {
        name: "Ver el catálogo",
        short_name: "Catálogo",
        url: "/catalogo/?source=shortcut",
        icons: [{ src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
      },
    ],
  };
}
