/**
 * Open Graph de las fichas /catalogo/p/{slug} y /catalogo/s/{slug} (lo usa
 * worker.ts). Puro y sin DOM para poder probarlo con node:test. TODO texto que
 * viene de la API se escapa antes de entrar al HTML.
 */
import {
  formatPEN,
  productPath,
  retailPriceCents,
  servicePath,
  type MediaItem,
  type PriceTier,
} from "@fa/shared";

export const SITE_NAME = "F&A Grupo Textil";
const DESCRIPTION_MAX = 140;

/**
 * Cloudflare Image Transformations: las fotos del CMS son originales de cámara
 * y WhatsApp descarta og:image de más de ~600 KB. Requiere "Image
 * Transformations" activo en la zona (si no, /cdn-cgi/image/ da 404).
 */
export const OG_IMAGE_TRANSFORM = "width=800,quality=75,fit=scale-down,format=jpeg";

export type ShareKind = "product" | "service";

/** Lo mínimo que necesita la vista previa de ProductDetail / ServiceDetail. */
export interface ShareItem {
  slug: string;
  name: string;
  description: string;
  showPriceOnWeb: boolean;
  tiers: readonly PriceTier[];
  media: readonly MediaItem[];
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

/** "Desde S/ 25.00 · descripción · F&A Grupo Textil" (el precio solo si la web lo muestra). */
export function shareDescription(item: ShareItem): string {
  const retail = item.showPriceOnWeb ? retailPriceCents(item.tiers) : null;
  const parts = [
    retail === null ? null : `Desde ${formatPEN(retail)}`,
    item.description ? truncate(item.description, DESCRIPTION_MAX) : null,
    SITE_NAME,
  ];
  return parts.filter((part): part is string => part !== null).join(" · ");
}

/** URL de la portada (menor `displayOrder`) vía /cdn-cgi/image, o null si no hay foto. */
export function shareImageUrl(item: ShareItem, origin: string, apiBaseUrl: string): string | null {
  const cover = [...item.media]
    .filter((media) => media.type === "image")
    .sort((a, b) => a.displayOrder - b.displayOrder)[0];
  if (!cover) return null;
  const key = cover.r2Key.split("/").map(encodeURIComponent).join("/");
  return `${origin}/cdn-cgi/image/${OG_IMAGE_TRANSFORM}/${apiBaseUrl}/api/media/${key}`;
}

export function sharePageUrl(kind: ShareKind, slug: string, origin: string): string {
  return `${origin}${kind === "product" ? productPath(slug) : servicePath(slug)}/`;
}

/** Bloque de <head> con título, descripción, Open Graph y Twitter card. */
export function renderHeadMeta(kind: ShareKind, item: ShareItem, origin: string, apiBaseUrl: string): string {
  const title = escapeHtml(`${item.name} | ${SITE_NAME}`);
  const ogTitle = escapeHtml(item.name);
  const description = escapeHtml(shareDescription(item));
  const url = escapeHtml(sharePageUrl(kind, item.slug, origin));
  const image = shareImageUrl(item, origin, apiBaseUrl);
  const lines = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}">`,
    `<link rel="canonical" href="${url}">`,
    `<meta property="og:type" content="${kind === "product" ? "product" : "website"}">`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}">`,
    `<meta property="og:locale" content="es_PE">`,
    `<meta property="og:title" content="${ogTitle}">`,
    `<meta property="og:description" content="${description}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">`,
    `<meta name="twitter:title" content="${ogTitle}">`,
    `<meta name="twitter:description" content="${description}">`,
  ];
  if (image) {
    const safeImage = escapeHtml(image);
    lines.push(
      `<meta property="og:image" content="${safeImage}">`,
      `<meta property="og:image:type" content="image/jpeg">`,
      `<meta name="twitter:image" content="${safeImage}">`,
    );
  }
  return lines.join("\n");
}

const REPLACED_HEAD_TAGS: readonly RegExp[] = [
  /<title\b[^>]*>[\s\S]*?<\/title>/gi,
  /<meta\b[^>]*\bname=["']description["'][^>]*>/gi,
  /<meta\b[^>]*\bproperty=["']og:[^"']*["'][^>]*>/gi,
  /<meta\b[^>]*\bname=["']twitter:[^"']*["'][^>]*>/gi,
  /<link\b[^>]*\brel=["']canonical["'][^>]*>/gi,
];

/** Reemplaza las etiquetas de la página molde por las del ítem real. */
export function injectHeadMeta(html: string, headMeta: string): string {
  const cleaned = REPLACED_HEAD_TAGS.reduce((acc, pattern) => acc.replace(pattern, ""), html);
  const closing = cleaned.search(/<\/head>/i);
  if (closing === -1) return cleaned;
  // Función de reemplazo: evita que `$&` o `$1` de un nombre de producto se interpreten.
  return `${cleaned.slice(0, closing)}${headMeta}\n${cleaned.slice(closing)}`;
}
