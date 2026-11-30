/**
 * Tipos base del dominio F&A Grupo Textil, en espejo de las tablas de
 * apps/api/migrations (camelCase, booleans como boolean, dinero en céntimos).
 * Cambiar el esquema implica tocar la migración + el mapper de la API + este
 * archivo, juntos. Contrato completo: docs/DOMAIN.md.
 */

// ── Personas y puestos ──────────────────────────────────────────────────────

/** owner: todo + usuarios. admin: todo el negocio. seller: POS de su puesto. */
export const ROLES = ['owner', 'admin', 'seller'] as const;
export type Role = (typeof ROLES)[number];

/** Roles con acceso a todo el back-office (gastos, reportes, inventario, catálogo). */
export const ADMIN_ROLES: readonly Role[] = ['owner', 'admin'];

export function isAdminRole(role: Role): boolean {
  return ADMIN_ROLES.includes(role);
}

export interface User {
  id: number;
  email: string;
  name: string;
  role: Role;
  /** Puesto asignado; obligatorio para `seller`, opcional para admin/owner. */
  locationId: number | null;
  isActive: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

/** Pista para el POS: qué pestañas mostrar. No restringe lo que se puede vender. */
export const LOCATION_KINDS = ['retail', 'services', 'mixed'] as const;
export type LocationKind = (typeof LOCATION_KINDS)[number];

export interface Location {
  id: number;
  slug: string;
  name: string;
  kind: LocationKind;
  address: string;
  phone: string;
  /** Serie de la nota de venta, 4 caracteres A-Z0-9 (ej. 'NV01'). */
  receiptSeries: string;
  /** Próximo correlativo a emitir en ese puesto. */
  receiptNextNumber: number;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
}

// ── Catálogo ────────────────────────────────────────────────────────────────

export const CATEGORY_KINDS = ['product', 'service'] as const;
export type CategoryKind = (typeof CATEGORY_KINDS)[number];

export interface Category {
  id: number;
  kind: CategoryKind;
  slug: string;
  name: string;
  description: string;
  displayOrder: number;
  bannerImageKey: string | null;
  isActive: boolean;
  createdAt: string;
}

export interface Product {
  id: number;
  categoryId: number;
  slug: string;
  name: string;
  description: string;
  isActive: boolean;
  isFeatured: boolean;
  /** false → la web muestra "A consultar" y no expone escalas. */
  showPriceOnWeb: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

/** Talla × color: la unidad con stock. '' = "única". */
export interface ProductVariant {
  id: number;
  productId: number;
  size: string;
  color: string;
  sku: string | null;
  isActive: boolean;
  displayOrder: number;
  createdAt: string;
}

export type MediaType = 'image' | 'video';

export interface MediaItem {
  id: number;
  type: MediaType;
  r2Key: string;
  displayOrder: number;
  createdAt: string;
}

export interface ProductMedia extends MediaItem {
  productId: number;
}

export interface ServiceMedia extends MediaItem {
  serviceId: number;
}

/**
 * Escala de precio: desde `minQty` unidades, cada una cuesta `unitPriceCents`.
 * La de `minQty = 1` es el precio por menor (obligatoria si hay escalas).
 */
export interface PriceTier {
  minQty: number;
  unitPriceCents: number;
}

export interface Service {
  id: number;
  categoryId: number;
  slug: string;
  name: string;
  description: string;
  isActive: boolean;
  isFeatured: boolean;
  showPriceOnWeb: boolean;
  displayOrder: number;
  createdAt: string;
  updatedAt: string;
}

export const OPTION_SELECTIONS = ['single', 'multiple'] as const;
export type OptionSelection = (typeof OPTION_SELECTIONS)[number];

/** Nombres sugeridos en el CMS; el grupo admite cualquier nombre libre. */
export const SUGGESTED_OPTION_GROUPS = ['Técnica', 'Tamaño', 'Ubicación'] as const;

export interface ServiceOption {
  id: number;
  groupId: number;
  label: string;
  /** Recargo POR UNIDAD (0 = solo describe). */
  surchargeCents: number;
  displayOrder: number;
  isActive: boolean;
}

export interface ServiceOptionGroup {
  id: number;
  serviceId: number;
  name: string;
  selection: OptionSelection;
  isRequired: boolean;
  displayOrder: number;
  options: ServiceOption[];
}

export interface Fabric {
  id: number;
  name: string;
  weightLabel: string;
  description: string;
  imageKey: string | null;
  displayOrder: number;
  isActive: boolean;
  createdAt: string;
}

// ── Web ─────────────────────────────────────────────────────────────────────

export interface WhatsappConfig {
  phoneNumber: string;
  /** Encabezado del mensaje de cotización; admite [cliente] y [codigo]. */
  messageTemplate: string;
  updatedAt: string;
}

export const EVENT_TYPES = ['view', 'quote_click'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const QUOTE_STATUSES = ['new', 'contacted', 'won', 'lost'] as const;
export type QuoteStatus = (typeof QUOTE_STATUSES)[number];

// ── Operación ───────────────────────────────────────────────────────────────

export interface PaymentMethod {
  key: string;
  label: string;
  /** Suma al efectivo esperado del cierre de caja. */
  isCash: boolean;
  displayOrder: number;
  isActive: boolean;
}

export const CUSTOMER_TYPES = ['persona', 'empresa', 'colegio', 'equipo'] as const;
export type CustomerType = (typeof CUSTOMER_TYPES)[number];

export interface Customer {
  id: number;
  name: string;
  phone: string;
  /** DNI/RUC opcional (sale en la nota de venta). */
  documentNumber: string;
  organization: string;
  type: CustomerType;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

/** Línea de venta/pedido: variante de producto, servicio o línea libre (sin stock). */
export const LINE_KINDS = ['product', 'service', 'custom'] as const;
export type LineKind = (typeof LINE_KINDS)[number];

/** Opción de servicio congelada en la línea (snapshot en `options_json`). */
export interface SelectedServiceOption {
  optionId: number;
  groupName: string;
  label: string;
  surchargeCents: number;
}

/** Columnas comunes de `sale_items` y `order_items`. */
export interface LineItem {
  id: number;
  lineKind: LineKind;
  variantId: number | null;
  serviceId: number | null;
  description: string;
  /** 'M / Blanco' en productos; '' en el resto. */
  variantLabel: string;
  options: SelectedServiceOption[] | null;
  note: string;
  quantity: number;
  /** Precio de lista (escala + recargos) sugerido por el sistema. */
  listUnitPriceCents: number;
  /** Precio REAL cobrado (regateo). */
  unitPriceCents: number;
  /** unitPriceCents × quantity. */
  lineTotalCents: number;
}

export interface SaleItem extends LineItem {
  saleId: number;
}

export interface OrderItem extends LineItem {
  orderId: number;
}

/**
 * Firma de autoría de un registro operativo. `createdBy`/`createdAt` ya
 * identifican al autor; aquí viaja su nombre (resuelto en la consulta, sin N+1).
 */
export interface CreatorStamp {
  createdByName: string | null;
}

/** Registros editables: además, quién y cuándo hizo la ÚLTIMA edición (null = nunca se editó). */
export interface AuditStamp extends CreatorStamp {
  editedAt: string | null;
  editedBy: number | null;
  editedByName: string | null;
}

export interface Sale extends CreatorStamp {
  id: number;
  locationId: number;
  sessionId: number;
  receiptNumber: string;
  createdAt: string;
  createdBy: number | null;
  customerId: number | null;
  customerName: string;
  customerDocument: string;
  listTotalCents: number;
  totalCents: number;
  paymentMethod: string;
  cashReceivedCents: number | null;
  note: string;
  clientUuid: string;
  voidedAt: string | null;
  voidedBy: number | null;
  voidReason: string | null;
}

export const ORDER_STATUSES = ['pending', 'in_production', 'ready', 'delivered', 'cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Order extends AuditStamp {
  id: number;
  number: number;
  /** formatOrderCode(number): 'PED-000045'. */
  code: string;
  locationId: number;
  customerId: number | null;
  customerName: string;
  customerPhone: string;
  quoteId: number | null;
  status: OrderStatus;
  listTotalCents: number;
  totalCents: number;
  /** Día local de Lima 'YYYY-MM-DD' o null. */
  dueDate: string | null;
  notes: string;
  clientUuid: string;
  createdAt: string;
  createdBy: number | null;
  updatedAt: string;
  deliveredAt: string | null;
  deliveredBy: number | null;
  cancelledAt: string | null;
  cancelledBy: number | null;
  cancelReason: string | null;
}

export interface OrderPayment extends CreatorStamp {
  id: number;
  orderId: number;
  locationId: number;
  cashSessionId: number | null;
  amountCents: number;
  paymentMethod: string;
  note: string;
  clientUuid: string;
  createdAt: string;
  createdBy: number | null;
  voidedAt: string | null;
  voidedBy: number | null;
  voidReason: string | null;
}

export const MOVEMENT_TYPES = [
  'production',
  'sale',
  'sale_void',
  'transfer_out',
  'transfer_in',
  'adjustment',
  'order_delivery',
  'return',
] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

export interface InventoryMovement {
  id: number;
  variantId: number;
  locationId: number;
  qtyDelta: number;
  type: MovementType;
  saleId: number | null;
  orderId: number | null;
  transferId: string | null;
  note: string;
  userId: number | null;
  createdAt: string;
}

export interface InventoryLevel {
  variantId: number;
  locationId: number;
  /** Puede ser negativo (se permite vender sin stock cargado; se reporta). */
  quantity: number;
  updatedAt: string;
}

export interface CashSession {
  id: number;
  locationId: number;
  openedAt: string;
  openedBy: number | null;
  openingCashCents: number;
  closedAt: string | null;
  closedBy: number | null;
  /** Nombres de quien abrió y de quien cerró la caja. */
  openedByName: string | null;
  closedByName: string | null;
  countedCashCents: number | null;
  expectedCashCents: number | null;
  notes: string;
}

export interface ExpenseCategory {
  id: number;
  name: string;
  parentId: number | null;
  color: string | null;
  isActive: boolean;
}

export interface Expense extends AuditStamp {
  id: number;
  /** Día local de Lima, YYYY-MM-DD. */
  date: string;
  amountCents: number;
  categoryId: number;
  /** null = gasto general del negocio. */
  locationId: number | null;
  description: string;
  paymentMethod: string;
  paidFromRegister: boolean;
  sessionId: number | null;
  createdBy: number | null;
  createdAt: string;
}
