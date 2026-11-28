import { PRODUCT_MEDIA_KEY_PREFIX, SERVICE_MEDIA_KEY_PREFIX, type CategoryKind } from '@fa/shared';

/**
 * Productos y servicios son casi gemelos (escalas, media, categoría, slug). Esta
 * config reúne lo único que cambia entre ambos para compartir rutas y queries.
 * Los nombres de tabla/columna salen de estas constantes, nunca de input del
 * usuario: es lo único que se interpola en el SQL.
 */
export interface ItemConfig {
  kind: CategoryKind;
  table: 'products' | 'services';
  tierTable: 'price_tiers' | 'service_price_tiers';
  mediaTable: 'product_media' | 'service_media';
  /** Columna FK de las tablas hijas (escalas, media, eventos). */
  fk: 'product_id' | 'service_id';
  mediaPrefix: string;
  /** Con artículo para los mensajes de error ("Producto no encontrado"). */
  label: string;
}

export const PRODUCT_CONFIG: ItemConfig = {
  kind: 'product',
  table: 'products',
  tierTable: 'price_tiers',
  mediaTable: 'product_media',
  fk: 'product_id',
  mediaPrefix: PRODUCT_MEDIA_KEY_PREFIX,
  label: 'Producto',
};

export const SERVICE_CONFIG: ItemConfig = {
  kind: 'service',
  table: 'services',
  tierTable: 'service_price_tiers',
  mediaTable: 'service_media',
  fk: 'service_id',
  mediaPrefix: SERVICE_MEDIA_KEY_PREFIX,
  label: 'Servicio',
};
