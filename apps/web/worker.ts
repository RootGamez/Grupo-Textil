import type { ProductDetail, ServiceDetail } from "@fa/shared";
import { injectHeadMeta, renderHeadMeta, type ShareKind } from "./lib/ogMeta";

/**
 * Worker de Cloudflare: vista previa de producto/servicio en WhatsApp. El
 * proyecto es "Workers con assets estáticos" (NO Cloudflare Pages), así que la
 * carpeta `functions/` no sirve; esto es lo que realmente intercepta requests.
 *
 * `wrangler.jsonc` solo invoca este Worker para `/catalogo/p/*` y
 * `/catalogo/s/*` (`run_worker_first`); el resto del sitio lo sirve Cloudflare
 * directo desde `assets`, sin pasar por aquí.
 *
 * El sitio es export estático (`output: "export"`): solo existen las páginas
 * "molde" `/catalogo/p/_/` y `/catalogo/s/_/`. Para `/catalogo/p/{slug}` este
 * Worker:
 *   1. consulta la API pública (siempre al día con el CMS, sin rebuild),
 *   2. toma el HTML del molde y le reemplaza título, descripción y Open Graph
 *      (foto, nombre, "desde S/ X") por los del ítem,
 *   3. lo devuelve en la URL real. El crawler de WhatsApp ve el Open Graph y el
 *      navegador hidrata la página, que lee el slug de la URL y carga el detalle.
 *
 * Si la API falla se sirve el molde sin tocar (el cliente muestra su propio
 * estado de error); si el ítem no existe, el mismo molde con status 404.
 */

interface Fetcher {
  fetch(request: Request): Promise<Response>;
}

interface Env {
  ASSETS: Fetcher;
  API_BASE_URL?: string;
}

// En producción API_BASE_URL llega por `wrangler deploy --var` desde GitHub
// Actions (variable API_URL del repo). Este fallback solo sirve en local.
const DEFAULT_API_BASE_URL = "http://localhost:8787";

const SHARE_ROUTE = /^\/catalogo\/([ps])\/([^/]+)\/?$/;
const SHELL_SLUG = "_";
const API_TIMEOUT_MS = 4000;

const KIND_BY_SEGMENT: Record<string, ShareKind> = { p: "product", s: "service" };
const API_PATH_BY_KIND: Record<ShareKind, string> = { product: "products", service: "services" };

type Lookup =
  | { status: "found"; item: ProductDetail | ServiceDetail }
  | { status: "missing" }
  | { status: "unavailable" };

async function lookupItem(kind: ShareKind, slug: string, apiBaseUrl: string): Promise<Lookup> {
  try {
    const res = await fetch(`${apiBaseUrl}/api/public/${API_PATH_BY_KIND[kind]}/${encodeURIComponent(slug)}`, {
      signal: AbortSignal.timeout(API_TIMEOUT_MS),
    });
    if (res.status === 404) return { status: "missing" };
    if (!res.ok) return { status: "unavailable" };
    return { status: "found", item: (await res.json()) as ProductDetail | ServiceDetail };
  } catch {
    // Red caída o timeout: se degrada al molde, nunca un error crudo.
    return { status: "unavailable" };
  }
}

async function handleShare(request: Request, env: Env, kind: ShareKind, slug: string): Promise<Response> {
  const url = new URL(request.url);
  const shellPath = `/catalogo/${kind === "product" ? "p" : "s"}/${SHELL_SLUG}/`;
  const shell = await env.ASSETS.fetch(new Request(new URL(shellPath, url.origin), request));
  if (!shell.ok) return shell;

  const apiBaseUrl = (env.API_BASE_URL ?? DEFAULT_API_BASE_URL).replace(/\/$/, "");
  const lookup = await lookupItem(kind, slug, apiBaseUrl);

  const html = await shell.text();
  const body =
    lookup.status === "found" ? injectHeadMeta(html, renderHeadMeta(kind, lookup.item, url.origin, apiBaseUrl)) : html;

  const headers = new Headers({ "content-type": "text/html; charset=utf-8" });
  // Corto a propósito: un cambio de foto/precio en el CMS tarda como mucho esto
  // en reflejarse en un link ya compartido. Sin caché cuando la API falló.
  headers.set("cache-control", lookup.status === "unavailable" ? "no-store" : "public, max-age=300");
  return new Response(body, { status: lookup.status === "missing" ? 404 : 200, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const match = SHARE_ROUTE.exec(url.pathname);
    const kind = match?.[1] ? KIND_BY_SEGMENT[match[1]] : undefined;
    const rawSlug = match?.[2];
    if (!kind || !rawSlug || (request.method !== "GET" && request.method !== "HEAD")) {
      return env.ASSETS.fetch(request);
    }

    let slug: string;
    try {
      slug = decodeURIComponent(rawSlug);
    } catch {
      return env.ASSETS.fetch(request);
    }
    if (slug === SHELL_SLUG) return env.ASSETS.fetch(request);
    return handleShare(request, env, kind, slug);
  },
};
