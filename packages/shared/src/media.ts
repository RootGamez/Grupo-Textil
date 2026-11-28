/**
 * Reglas de subida de media a R2. Fuente única: la API las aplica al recibir
 * el archivo y el CMS las reusa para validar antes de subir.
 */
import type { MediaType } from './types';

/** Tamaño máximo por archivo: acota la memoria del Worker y el costo de R2. */
export const MEDIA_MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

/**
 * MIME permitidos y su extensión canónica. La extensión se deriva de acá y
 * NUNCA del nombre de archivo del cliente. SVG excluido a propósito (XSS).
 */
export const ALLOWED_MEDIA_MIME: Record<string, { type: MediaType; ext: string }> = {
  'image/jpeg': { type: 'image', ext: 'jpg' },
  'image/png': { type: 'image', ext: 'png' },
  'image/webp': { type: 'image', ext: 'webp' },
  'image/gif': { type: 'image', ext: 'gif' },
  'video/mp4': { type: 'video', ext: 'mp4' },
  'video/webm': { type: 'video', ext: 'webm' },
};

/** Prefijos R2 por recurso. Clave final: `{prefijo}{id}/{uuid}.{ext}`. */
export const PRODUCT_MEDIA_KEY_PREFIX = 'products/';
export const SERVICE_MEDIA_KEY_PREFIX = 'services/';
export const CATEGORY_MEDIA_KEY_PREFIX = 'categories/';
export const FABRIC_MEDIA_KEY_PREFIX = 'fabrics/';

/**
 * Prefijos R2 servibles públicamente. El endpoint público de media solo
 * entrega objetos bajo estos prefijos, nunca claves arbitrarias del bucket.
 */
export const PUBLIC_MEDIA_PREFIXES = [
  PRODUCT_MEDIA_KEY_PREFIX,
  SERVICE_MEDIA_KEY_PREFIX,
  CATEGORY_MEDIA_KEY_PREFIX,
  FABRIC_MEDIA_KEY_PREFIX,
] as const;

/** Límite en MB para mensajes de error legibles. */
export const MEDIA_MAX_UPLOAD_MB = Math.floor(MEDIA_MAX_UPLOAD_BYTES / (1024 * 1024));

/** ¿La clave cae bajo un prefijo público? (evita servir objetos privados del bucket). */
export function isPublicMediaKey(key: string): boolean {
  if (key.includes('..') || key.startsWith('/')) return false;
  return PUBLIC_MEDIA_PREFIXES.some((prefix) => key.startsWith(prefix) && key.length > prefix.length);
}
