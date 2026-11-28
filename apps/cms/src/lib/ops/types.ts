/**
 * Formas de respuesta de la API que NO están (todavía) en `@fa/shared/dto.ts`.
 * Son el contrato que asume el CMS; si la API difiere, se ajusta aquí.
 */
import type {
  CashSessionDetail,
  Location,
  PriceTier,
  Sale,
  SalesByPaymentRow,
  ServiceOptionGroup,
  VariantStock,
} from '@fa/shared';

/** Producto del POS: escalas + variantes con el stock del puesto consultado. */
export interface PosProduct {
  id: number;
  name: string;
  categoryName: string;
  tiers: PriceTier[];
  variants: VariantStock[];
}

/** Servicio del POS: escalas + grupos de opciones (activas). */
export interface PosService {
  id: number;
  name: string;
  categoryName: string;
  tiers: PriceTier[];
  optionGroups: ServiceOptionGroup[];
}

/** GET /pos/catalog?locationId= (vendedor: forzado a su puesto; admin debe pasar locationId). */
export interface PosCatalog {
  products: PosProduct[];
  services: PosService[];
}

/** Lo que devuelve la API: igual, pero sin `categoryName` (el CMS lo deja vacío) y con `location`. */
export interface RawPosCatalog {
  location: Pick<Location, 'id' | 'slug' | 'name' | 'kind'>;
  products: Array<Omit<PosProduct, 'categoryName'> & { categoryName?: string }>;
  services: Array<Omit<PosService, 'categoryName'> & { categoryName?: string }>;
}

/** GET /cash-sessions/current y /cash-sessions/:id (abierta: resumen en vivo; cerrada: snapshot). */
export type CashSessionView = CashSessionDetail;

/** Fila del historial de ventas (GET /sales devuelve la venta sin líneas). */
export type SaleListRow = Sale;

/**
 * GET /reports/today (todos los roles; vendedor solo su puesto, sin gastos ni
 * utilidad). Espejo de `TodayReport` de apps/api/src/routes/reports.ts.
 */
export interface TodayReport {
  /** Día local 'YYYY-MM-DD'. */
  date: string;
  locationId: number | null;
  incomeCents: number;
  salesCents: number;
  orderPaymentsCents: number;
  salesCount: number;
  averageTicketCents: number | null;
  byPayment: SalesByPaymentRow[];
}
