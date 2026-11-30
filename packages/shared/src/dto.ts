/**
 * Contratos de RESPUESTA de la API (los de request son los `z.infer` de los
 * esquemas). Web, CMS y API importan estos tipos para no desincronizarse.
 */
import type { EstimatedQuote, EstimatedQuoteLine } from './pricing';
import type {
  CashSession,
  Category,
  Customer,
  Expense,
  ExpenseCategory,
  Fabric,
  InventoryMovement,
  Location,
  Order,
  OrderItem,
  OrderPayment,
  PriceTier,
  Product,
  ProductMedia,
  ProductVariant,
  QuoteStatus,
  Role,
  Sale,
  SaleItem,
  Service,
  ServiceMedia,
  ServiceOptionGroup,
} from './types';

// ── Genéricos y auth ────────────────────────────────────────────────────────

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface MessageResponse {
  message: string;
}

export interface LoginResponse {
  token: string;
}

/** Cambiar la contraseña invalida tokens viejos; se devuelve uno nuevo. */
export interface ChangePasswordResponse {
  token: string;
}

/** GET /auth/me: el usuario con su puesto resuelto (el POS lo usa para fijar el puesto). */
export interface MeResponse {
  id: number;
  email: string;
  name: string;
  role: Role;
  location: Pick<Location, 'id' | 'slug' | 'name' | 'kind'> | null;
}

// ── Catálogo ────────────────────────────────────────────────────────────────

/** Producto completo (CMS y ficha pública). En la web, `tiers` = [] si `showPriceOnWeb` es false. */
export interface ProductDetail extends Product {
  category: Pick<Category, 'id' | 'slug' | 'name'>;
  variants: ProductVariant[];
  tiers: PriceTier[];
  media: ProductMedia[];
}

/** Tarjeta de catálogo: precio "desde" = escala más barata; null = "A consultar". */
export interface ProductCard extends Product {
  coverImageKey: string | null;
  retailPriceCents: number | null;
  fromPriceCents: number | null;
  tiers: PriceTier[];
}

export interface ServiceDetail extends Service {
  category: Pick<Category, 'id' | 'slug' | 'name'>;
  tiers: PriceTier[];
  optionGroups: ServiceOptionGroup[];
  media: ServiceMedia[];
}

export interface ServiceCard extends Service {
  coverImageKey: string | null;
  fromPriceCents: number | null;
}

export interface CatalogSection<T> {
  category: Category;
  items: T[];
}

/** GET /public/catalog: todo lo que la web necesita en una llamada. */
export interface PublicCatalog {
  products: CatalogSection<ProductCard>[];
  services: CatalogSection<ServiceCard>[];
  fabrics: Fabric[];
}

/** Variante con su stock en el puesto consultado (POS / inventario). */
export interface VariantStock extends ProductVariant {
  productName: string;
  quantity: number;
}

// ── Cotizaciones ────────────────────────────────────────────────────────────

/** POST /public/quotes → la API recalcula, guarda y devuelve el mensaje listo. */
export interface CreateQuoteResponse {
  code: string;
  quote: EstimatedQuote;
  /** Mensaje de buildQuoteMessage. */
  message: string;
  whatsappUrl: string;
}

export interface QuoteRecord {
  id: number;
  code: string;
  customerName: string;
  phone: string;
  note: string;
  lines: EstimatedQuoteLine[];
  estimatedTotalCents: number;
  hasUnpricedLines: boolean;
  status: QuoteStatus;
  createdAt: string;
}

// ── Ventas, pedidos, inventario ─────────────────────────────────────────────

export interface SaleDetail extends Sale {
  items: SaleItem[];
  location: Pick<Location, 'id' | 'name' | 'receiptSeries'>;
  sellerName: string | null;
  /** listTotal − total (regateo). */
  discountCents: number;
  /** cashReceived − total; null si no hubo efectivo recibido. */
  changeCents: number | null;
}

export interface OrderDetail extends Order {
  items: OrderItem[];
  payments: OrderPayment[];
  paidCents: number;
  balanceCents: number;
  customer: Customer | null;
}

/** Fila del dashboard de pedidos pendientes / saldos por cobrar. */
export interface OrderSummaryRow
  extends Pick<
    Order,
    | 'id'
    | 'code'
    | 'locationId'
    | 'customerName'
    | 'customerPhone'
    | 'status'
    | 'totalCents'
    | 'dueDate'
    | 'createdAt'
    | 'createdByName'
    | 'editedAt'
    | 'editedByName'
  > {
  paidCents: number;
  balanceCents: number;
  /** Resumen de líneas para la tarjeta: '2× Camisa polo, Arreglo de basta'. */
  itemsSummary: string;
}

export interface InventoryMovementRow extends InventoryMovement {
  productName: string;
  variantLabel: string;
  locationName: string;
  userName: string | null;
}

/** Matriz de stock: una fila por variante, una columna por puesto. */
export interface StockRow {
  variantId: number;
  productId: number;
  productName: string;
  variantLabel: string;
  /** Talla y color por separado (vacío = "única"); `variantLabel` es su unión. */
  size: string;
  color: string;
  sku: string | null;
  /** Clave R2 de la portada del producto (null = sin foto). */
  coverImageKey: string | null;
  /** locationId → cantidad (ausente = 0). */
  byLocation: Record<number, number>;
  total: number;
}

// ── Caja ────────────────────────────────────────────────────────────────────

export interface CashMethodTotal {
  paymentMethod: string;
  label: string;
  /** Ventas + abonos con ese método. */
  count: number;
  totalCents: number;
}

export interface CashTopProduct {
  description: string;
  quantity: number;
  totalCents: number;
}

export interface CashSessionTotals {
  sessionId: number;
  locationId: number;
  openedAt: string;
  openingCashCents: number;
  salesCount: number;
  voidedSalesCount: number;
  salesTotalCents: number;
  /** Descuento por regateo de las ventas no anuladas. */
  salesDiscountCents: number;
  orderPaymentsCount: number;
  orderPaymentsCents: number;
  /** salesTotal + orderPayments: ingresos de la sesión. */
  incomeCents: number;
  byMethod: CashMethodTotal[];
  cashExpensesCents: number;
  topProducts: CashTopProduct[];
}

/** En vivo (caja abierta) o base del snapshot. */
export interface CashSessionSummary extends CashSessionTotals {
  /** apertura + efectivo (ventas + abonos) − gastos de caja; nunca negativo. */
  expectedCashCents: number;
}

export interface ReconciledCloseSnapshot extends CashSessionSummary {
  reconciled: true;
  closedAt: string;
  countedCashCents: number;
  /** contado − esperado: negativo = faltante. */
  differenceCents: number;
}

export interface UnreconciledCloseSnapshot extends CashSessionTotals {
  reconciled: false;
  closedAt: string;
}

/** Foto inmutable guardada en `cash_sessions.close_snapshot_json`. */
export type CashCloseSnapshot = ReconciledCloseSnapshot | UnreconciledCloseSnapshot;

export function isReconciledSnapshot(snapshot: CashCloseSnapshot): snapshot is ReconciledCloseSnapshot {
  return snapshot.reconciled;
}

export interface CashSessionDetail extends CashSession {
  summary: CashSessionSummary | UnreconciledCloseSnapshot;
  closeSnapshot: CashCloseSnapshot | null;
}

// ── Gastos ──────────────────────────────────────────────────────────────────

export interface ExpenseCategoryNode extends ExpenseCategory {
  expenseCount: number;
  children: ExpenseCategoryNode[];
}

export interface ExpenseDayTotal {
  date: string;
  totalCents: number;
}

export interface ExpenseListResult extends PaginatedResult<Expense> {
  totalCents: number;
  dayTotals: ExpenseDayTotal[];
}
