/**
 * Filas tal cual las devuelve D1 (snake_case) y mappers a los tipos de dominio
 * (camelCase, en @fa/shared). D1 no tiene ORM: se mapea a mano.
 * Regla: cambio de esquema ⇒ tocar migración + Row + mapper + tipo compartido, juntos.
 * Los booleans llegan como 0/1 y el dinero como céntimos enteros (pasa tal cual).
 */
import type {
  Category,
  CategoryKind,
  Customer,
  CustomerType,
  EstimatedQuoteLine,
  Fabric,
  InventoryMovement,
  Location,
  LocationKind,
  MediaType,
  MovementType,
  OptionSelection,
  PaymentMethod,
  Product,
  ProductMedia,
  ProductVariant,
  QuoteRecord,
  QuoteStatus,
  Role,
  Service,
  ServiceMedia,
  ServiceOption,
  ServiceOptionGroup,
  User,
  WhatsappConfig,
} from '@fa/shared';

// ── Personas y puestos ──────────────────────────────────────────────────────

export interface UserRow {
  id: number;
  email: string;
  password_hash: string;
  name: string;
  role: Role;
  location_id: number | null;
  is_active: number;
  token_version: number;
  last_login_at: string | null;
  created_at: string;
}
export const mapUser = (r: UserRow): User => ({
  id: r.id,
  email: r.email,
  name: r.name,
  role: r.role,
  locationId: r.location_id,
  isActive: Boolean(r.is_active),
  createdAt: r.created_at,
  lastLoginAt: r.last_login_at,
});

export interface LocationRow {
  id: number;
  slug: string;
  name: string;
  kind: LocationKind;
  address: string;
  phone: string;
  receipt_series: string;
  receipt_next_number: number;
  display_order: number;
  is_active: number;
  created_at: string;
}
export const mapLocation = (r: LocationRow): Location => ({
  id: r.id,
  slug: r.slug,
  name: r.name,
  kind: r.kind,
  address: r.address,
  phone: r.phone,
  receiptSeries: r.receipt_series,
  receiptNextNumber: r.receipt_next_number,
  displayOrder: r.display_order,
  isActive: Boolean(r.is_active),
  createdAt: r.created_at,
});

export interface CustomerRow {
  id: number;
  name: string;
  phone: string;
  document_number: string;
  organization: string;
  type: CustomerType;
  notes: string;
  created_at: string;
  updated_at: string;
}
export const mapCustomer = (r: CustomerRow): Customer => ({
  id: r.id,
  name: r.name,
  phone: r.phone,
  documentNumber: r.document_number,
  organization: r.organization,
  type: r.type,
  notes: r.notes,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export interface PaymentMethodRow {
  key: string;
  label: string;
  is_cash: number;
  display_order: number;
  is_active: number;
}
export const mapPaymentMethod = (r: PaymentMethodRow): PaymentMethod => ({
  key: r.key,
  label: r.label,
  isCash: Boolean(r.is_cash),
  displayOrder: r.display_order,
  isActive: Boolean(r.is_active),
});

// ── Catálogo ────────────────────────────────────────────────────────────────

export interface CategoryRow {
  id: number;
  kind: CategoryKind;
  slug: string;
  name: string;
  description: string;
  display_order: number;
  banner_image_key: string | null;
  is_active: number;
  created_at: string;
}
export const mapCategory = (r: CategoryRow): Category => ({
  id: r.id,
  kind: r.kind,
  slug: r.slug,
  name: r.name,
  description: r.description,
  displayOrder: r.display_order,
  bannerImageKey: r.banner_image_key,
  isActive: Boolean(r.is_active),
  createdAt: r.created_at,
});

/** `products` y `services` comparten columnas: un solo Row y un solo mapper base. */
export interface CatalogItemRow {
  id: number;
  category_id: number;
  slug: string;
  name: string;
  description: string;
  is_active: number;
  is_featured: number;
  show_price_on_web: number;
  display_order: number;
  created_at: string;
  updated_at: string;
}
const mapCatalogItem = (r: CatalogItemRow): Product & Service => ({
  id: r.id,
  categoryId: r.category_id,
  slug: r.slug,
  name: r.name,
  description: r.description,
  isActive: Boolean(r.is_active),
  isFeatured: Boolean(r.is_featured),
  showPriceOnWeb: Boolean(r.show_price_on_web),
  displayOrder: r.display_order,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});
export const mapProduct = (r: CatalogItemRow): Product => mapCatalogItem(r);
export const mapService = (r: CatalogItemRow): Service => mapCatalogItem(r);

export interface VariantRow {
  id: number;
  product_id: number;
  size: string;
  color: string;
  sku: string | null;
  is_active: number;
  display_order: number;
  created_at: string;
}
export const mapVariant = (r: VariantRow): ProductVariant => ({
  id: r.id,
  productId: r.product_id,
  size: r.size,
  color: r.color,
  sku: r.sku,
  isActive: Boolean(r.is_active),
  displayOrder: r.display_order,
  createdAt: r.created_at,
});

export interface TierRow {
  /** product_id o service_id según la tabla consultada (se normaliza con alias `item_id`). */
  item_id: number;
  min_qty: number;
  unit_price_cents: number;
}

/** Media de producto o servicio (`item_id` es alias de product_id / service_id). */
export interface MediaRow {
  id: number;
  item_id: number;
  type: MediaType;
  r2_key: string;
  display_order: number;
  created_at: string;
}
const mapMediaBase = (r: MediaRow) => ({
  id: r.id,
  type: r.type,
  r2Key: r.r2_key,
  displayOrder: r.display_order,
  createdAt: r.created_at,
});
export const mapProductMedia = (r: MediaRow): ProductMedia => ({ ...mapMediaBase(r), productId: r.item_id });
export const mapServiceMedia = (r: MediaRow): ServiceMedia => ({ ...mapMediaBase(r), serviceId: r.item_id });

export interface OptionGroupRow {
  id: number;
  service_id: number;
  name: string;
  selection: OptionSelection;
  is_required: number;
  display_order: number;
}
export interface OptionRow {
  id: number;
  group_id: number;
  label: string;
  surcharge_cents: number;
  display_order: number;
  is_active: number;
}
export const mapOption = (r: OptionRow): ServiceOption => ({
  id: r.id,
  groupId: r.group_id,
  label: r.label,
  surchargeCents: r.surcharge_cents,
  displayOrder: r.display_order,
  isActive: Boolean(r.is_active),
});
export const mapOptionGroup = (r: OptionGroupRow, options: ServiceOption[]): ServiceOptionGroup => ({
  id: r.id,
  serviceId: r.service_id,
  name: r.name,
  selection: r.selection,
  isRequired: Boolean(r.is_required),
  displayOrder: r.display_order,
  options,
});

export interface FabricRow {
  id: number;
  name: string;
  weight_label: string;
  description: string;
  image_key: string | null;
  display_order: number;
  is_active: number;
  created_at: string;
}
export const mapFabric = (r: FabricRow): Fabric => ({
  id: r.id,
  name: r.name,
  weightLabel: r.weight_label,
  description: r.description,
  imageKey: r.image_key,
  displayOrder: r.display_order,
  isActive: Boolean(r.is_active),
  createdAt: r.created_at,
});

// ── Web ─────────────────────────────────────────────────────────────────────

export interface WhatsappRow {
  id: number;
  phone_number: string;
  message_template: string;
  updated_at: string;
}
export const mapWhatsapp = (r: WhatsappRow): WhatsappConfig => ({
  phoneNumber: r.phone_number,
  messageTemplate: r.message_template,
  updatedAt: r.updated_at,
});

export interface QuoteRow {
  id: number;
  code: string;
  customer_name: string;
  phone: string;
  note: string;
  items_json: string;
  estimated_total_cents: number;
  has_unpriced_lines: number;
  status: QuoteStatus;
  created_at: string;
}
export const mapQuote = (r: QuoteRow): QuoteRecord => ({
  id: r.id,
  code: r.code,
  customerName: r.customer_name,
  phone: r.phone,
  note: r.note,
  // json_valid() lo garantiza el CHECK; solo POST /public/quotes escribe, con la forma del tipo.
  lines: JSON.parse(r.items_json) as EstimatedQuoteLine[],
  estimatedTotalCents: r.estimated_total_cents,
  hasUnpricedLines: Boolean(r.has_unpriced_lines),
  status: r.status,
  createdAt: r.created_at,
});

// ── Inventario ──────────────────────────────────────────────────────────────

export interface MovementRow {
  id: number;
  variant_id: number;
  location_id: number;
  qty_delta: number;
  type: MovementType;
  sale_id: number | null;
  order_id: number | null;
  transfer_id: string | null;
  note: string;
  user_id: number | null;
  created_at: string;
}
export const mapMovement = (r: MovementRow): InventoryMovement => ({
  id: r.id,
  variantId: r.variant_id,
  locationId: r.location_id,
  qtyDelta: r.qty_delta,
  type: r.type,
  saleId: r.sale_id,
  orderId: r.order_id,
  transferId: r.transfer_id,
  note: r.note,
  userId: r.user_id,
  createdAt: r.created_at,
});
