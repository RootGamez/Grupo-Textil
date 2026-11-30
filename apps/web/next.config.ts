import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

// Export estático: el sitio es 100% estático (sin API routes, Server Actions ni
// SSR en runtime), así que `next build` genera la carpeta `out/` que sirve
// Cloudflare Pages directo como CDN. También funciona en VPS (Nginx) o cualquier
// hosting estático. Para volver a SSR con `next start`, quita `output: "export"`.
const baseConfig: NextConfig = {
  images: {
    // En export estático no hay servidor que optimice imágenes: next/image
    // se renderiza como <img> normal sirviendo los archivos tal cual.
    unoptimized: true,
  },
  // Rutas con barra final (/sobre/) → estructura de carpetas estable en CF Pages.
  trailingSlash: true,
  poweredByHeader: false,
  // @fa/shared es TS source-only (sin build propio): Next debe transpilarlo
  // igual que su propio código en vez de esperar un dist/ compilado.
  transpilePackages: ["@fa/shared"],
};

// En `next dev`, `output: "export"` obliga a que cada slug esté en
// generateStaticParams() y /catalogo/p/<slug> revienta (en producción el Worker
// sirve la página molde para cualquier slug, pero en dev no hay Worker). Por eso
// el export estático solo se activa fuera del servidor de desarrollo: en dev las
// rutas dinámicas se renderizan bajo demanda y el slug real se lee de la URL.
export default function config(phase: string): NextConfig {
  return phase === PHASE_DEVELOPMENT_SERVER ? baseConfig : { ...baseConfig, output: "export" };
}