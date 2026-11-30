/**
 * Filas de la operación tal cual las devuelve D1 (snake_case) y sus mappers a
 * los tipos de `@fa/shared` (camelCase). Cambio de esquema ⇒ migración + Row +
 * mapper + tipo compartido, juntos.
 */
import { mapAudit, mapCreator, type AuditNameCols } from './audit';
import type {
  CashCloseSnapshot,
  CashSession,
  Customer,
  CustomerType,
  Expense,
  ExpenseCategory,
  LineItem,
  LineKind,
  Order,
  OrderItem,
  OrderPayment,
  OrderStatus,
  Sale,
  SaleItem,
  SelectedServiceOption,
} from '@fa/shared';

export interface CashSessionRow {
  opened_by_name?: string | null;
  closed_by_name?: string | null;
  id: number;
  location_id: number;
  opened_at: string;
  opened_by: number | null;
  opening_cash_cents: number;
  closed_at: string | null;
  closed_by: number | null;
  counted_cash_cents: number | null;
  expected_cash_cents: number | null;
  notes: string;
  close_snapshot_json: string | null;
}

export const mapCashSession = (r: CashSessionRow): CashSession => ({
  id: r.id,
  locationId: r.location_id,
  openedAt: r.opened_at,
  openedBy: r.opened_by,
  openingCashCents: r.opening_cash_cents,
  closedAt: r.closed_at,
  closedBy: r.closed_by,
  openedByName: r.opened_by_name ?? null,
  closedByName: r.closed_by_name ?? null,
  countedCashCents: r.counted_cash_cents,
  expectedCashCents: r.expected_cash_cents,
  notes: r.notes,
});

/** El CHECK `json_valid` garantiza el JSON; solo el cierre de caja lo escribe, con la forma del tipo. */
export const parseCloseSnapshot = (r: Pick<CashSessionRow, 'close_snapshot_json'>): CashCloseSnapshot | null =>
  r.close_snapshot_json ? (JSON.parse(r.close_snapshot_json) as CashCloseSnapshot) : null;

export interface SaleRow extends AuditNameCols {
  id: number;
  location_id: number;
  session_id: number;
  receipt_series: string;
  receipt_seq: number;
  receipt_number: string;
  created_at: string;
  created_by: number | null;
  customer_id: number | null;
  customer_name: string;
  customer_document: string;
  list_total_cents: number;
  total_cents: number;
  payment_method: string;
  cash_received_cents: number | null;
  note: string;
  client_uuid: string;
  voided_at: string | null;
  voided_by: number | null;
  void_reason: string | null;
}

export const mapSale = (r: SaleRow): Sale => ({
  ...mapCreator(r),
  id: r.id,
  locationId: r.location_id,
  sessionId: r.session_id,
  receiptNumber: r.receipt_number,
  createdAt: r.created_at,
  createdBy: r.created_by,
  customerId: r.customer_id,
  customerName: r.customer_name,
  customerDocument: r.customer_document,
  listTotalCents: r.list_total_cents,
  totalCents: r.total_cents,
  paymentMethod: r.payment_method,
  cashReceivedCents: r.cash_received_cents,
  note: r.note,
  clientUuid: r.client_uuid,
  voidedAt: r.voided_at,
  voidedBy: r.voided_by,
  voidReason: r.void_reason,
});

/** Columnas comunes de `sale_items` y `order_items`. */
export interface LineItemRow {
  id: number;
  line_kind: LineKind;
  variant_id: number | null;
  service_id: number | null;
  description: string;
  variant_label: string;
  options_json: string | null;
  note: string;
  quantity: number;
  list_unit_price_cents: number;
  unit_price_cents: number;
  line_total_cents: number;
}

export interface SaleItemRow extends LineItemRow {
  sale_id: number;
}

export interface OrderItemRow extends LineItemRow {
  order_id: number;
}

const mapLineItem = (r: LineItemRow): LineItem => ({
  id: r.id,
  lineKind: r.line_kind,
  variantId: r.variant_id,
  serviceId: r.service_id,
  description: r.description,
  variantLabel: r.variant_label,
  options: r.options_json ? (JSON.parse(r.options_json) as SelectedServiceOption[]) : null,
  note: r.note,
  quantity: r.quantity,
  listUnitPriceCents: r.list_unit_price_cents,
  unitPriceCents: r.unit_price_cents,
  lineTotalCents: r.line_total_cents,
});

export const mapSaleItem = (r: SaleItemRow): SaleItem => ({ ...mapLineItem(r), saleId: r.sale_id });
export const mapOrderItem = (r: OrderItemRow): OrderItem => ({ ...mapLineItem(r), orderId: r.order_id });

export interface OrderRow extends AuditNameCols {
  id: number;
  number: number;
  code: string;
  location_id: number;
  customer_id: number | null;
  customer_name: string;
  customer_phone: string;
  quote_id: number | null;
  status: OrderStatus;
  list_total_cents: number;
  total_cents: number;
  due_date: string | null;
  notes: string;
  client_uuid: string;
  created_at: string;
  created_by: number | null;
  updated_at: string;
  updated_by: number | null;
  delivered_at: string | null;
  delivered_by: number | null;
  cancelled_at: string | null;
  cancelled_by: number | null;
  cancel_reason: string | null;
}

export const mapOrder = (r: OrderRow): Order => ({
  ...mapAudit(r, r.updated_by === null ? null : r.updated_at),
  id: r.id,
  number: r.number,
  code: r.code,
  locationId: r.location_id,
  customerId: r.customer_id,
  customerName: r.customer_name,
  customerPhone: r.customer_phone,
  quoteId: r.quote_id,
  status: r.status,
  listTotalCents: r.list_total_cents,
  totalCents: r.total_cents,
  dueDate: r.due_date,
  notes: r.notes,
  clientUuid: r.client_uuid,
  createdAt: r.created_at,
  createdBy: r.created_by,
  updatedAt: r.updated_at,
  deliveredAt: r.delivered_at,
  deliveredBy: r.delivered_by,
  cancelledAt: r.cancelled_at,
  cancelledBy: r.cancelled_by,
  cancelReason: r.cancel_reason,
});

export interface OrderPaymentRow extends AuditNameCols {
  id: number;
  order_id: number;
  location_id: number;
  cash_session_id: number | null;
  amount_cents: number;
  payment_method: string;
  note: string;
  client_uuid: string;
  created_at: string;
  created_by: number | null;
  voided_at: string | null;
  voided_by: number | null;
  void_reason: string | null;
}

export const mapOrderPayment = (r: OrderPaymentRow): OrderPayment => ({
  ...mapCreator(r),
  id: r.id,
  orderId: r.order_id,
  locationId: r.location_id,
  cashSessionId: r.cash_session_id,
  amountCents: r.amount_cents,
  paymentMethod: r.payment_method,
  note: r.note,
  clientUuid: r.client_uuid,
  createdAt: r.created_at,
  createdBy: r.created_by,
  voidedAt: r.voided_at,
  voidedBy: r.voided_by,
  voidReason: r.void_reason,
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

export interface ExpenseCategoryRow {
  id: number;
  name: string;
  parent_id: number | null;
  color: string | null;
  is_active: number;
}

export const mapExpenseCategory = (r: ExpenseCategoryRow): ExpenseCategory => ({
  id: r.id,
  name: r.name,
  parentId: r.parent_id,
  color: r.color,
  isActive: Boolean(r.is_active),
});

export interface ExpenseRow extends AuditNameCols {
  id: number;
  date: string;
  amount_cents: number;
  category_id: number;
  location_id: number | null;
  description: string;
  payment_method: string;
  paid_from_register: number;
  session_id: number | null;
  created_by: number | null;
  created_at: string;
  updated_by: number | null;
  updated_at: string | null;
  deleted_at: string | null;
}

export const mapExpense = (r: ExpenseRow): Expense => ({
  ...mapAudit(r, r.updated_at),
  id: r.id,
  date: r.date,
  amountCents: r.amount_cents,
  categoryId: r.category_id,
  locationId: r.location_id,
  description: r.description,
  paymentMethod: r.payment_method,
  paidFromRegister: Boolean(r.paid_from_register),
  sessionId: r.session_id,
  createdBy: r.created_by,
  createdAt: r.created_at,
});
