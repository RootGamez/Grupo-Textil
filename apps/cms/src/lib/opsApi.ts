/**
 * Llamadas HTTP de las pantallas de operación (POS, caja, ventas, pedidos,
 * gastos, reportes). Contrato: docs/DOMAIN.md §8. Los listados aceptan un
 * arreglo directo o un envoltorio paginado (`asArray`).
 */
import type {
  CashSession,
  CloseSessionInput,
  CreateOrderInput,
  CreateSaleInput,
  Customer,
  CustomerInput,
  DiscountBySellerRow,
  Expense,
  ExpenseCategory,
  ExpenseCategoryInput,
  ExpenseCategoryNode,
  ExpenseCategoryUpdateInput,
  ExpenseInput,
  ExpenseListResult,
  ExpenseUpdateInput,
  ExpensesByCategoryReport,
  Location,
  LocationReportRow,
  MeResponse,
  NegativeStockRow,
  OpenSessionInput,
  OrderDetail,
  OrderPaymentInput,
  OrderStatusInput,
  OrderSummaryRow,
  PaginatedResult,
  PaymentMethod,
  ReceivablesReport,
  ReportGranularity,
  ReportQuery,
  ReportSummary,
  SaleDetail,
  SalesByPaymentRow,
  StockRow,
  TimeseriesReport,
  TopProductsReport,
} from '@fa/shared';
import { api } from './api';
import { cached } from './cache';
import { asArray } from './ops/list';
import type { CashSessionView, PosCatalog, RawPosCatalog, SaleListRow, TodayReport } from './ops/types';
import { normalizeCatalog } from './posCatalog';

const qs = (params: Record<string, string | number | null | undefined>): string => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== '') search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
};

// ── Sesión y puestos ────────────────────────────────────────────────────────

// Datos de referencia: se reutilizan entre vistas (caché corta, se vacía al escribir).
const REFERENCE_TTL_MS = 60_000;
export const fetchMe = () => cached('me', REFERENCE_TTL_MS, () => api.get<MeResponse>('/auth/me'));
export const fetchLocations = () =>
  cached('locations', REFERENCE_TTL_MS, async () => asArray<Location>(await api.get<unknown>('/locations')));
export const fetchPaymentMethods = () =>
  cached('payment-methods', REFERENCE_TTL_MS, async () => asArray<PaymentMethod>(await api.get<unknown>('/payment-methods')));

// ── Clientes ────────────────────────────────────────────────────────────────

export const searchCustomers = async (search: string) =>
  asArray<Customer>(await api.get<unknown>(`/customers${qs({ search, pageSize: 6 })}`));
export const createCustomer = (input: CustomerInput) => api.post<Customer>('/customers', input);

// ── POS y caja ──────────────────────────────────────────────────────────────

export const fetchPosCatalog = async (locationId: number): Promise<PosCatalog> =>
  normalizeCatalog(await api.get<Partial<RawPosCatalog>>(`/pos/catalog${qs({ locationId })}`));

export const fetchCurrentSession = (locationId: number) =>
  api.get<CashSessionView | null>(`/cash-sessions/current${qs({ locationId })}`);
export const openCashSession = (input: OpenSessionInput) => api.post<CashSessionView>('/cash-sessions', input);
export const closeCashSession = (sessionId: number, input: CloseSessionInput) =>
  api.post<CashSessionView>(`/cash-sessions/${sessionId}/close`, input);
export const fetchCashSession = (sessionId: number) => api.get<CashSessionView>(`/cash-sessions/${sessionId}`);
export const fetchCashSessions = async (locationId: number | null, from: string, to: string) =>
  asArray<CashSession>(await api.get<unknown>(`/cash-sessions${qs({ locationId, from, to, pageSize: PAGE_SIZE })}`));

// ── Ventas ──────────────────────────────────────────────────────────────────

export const createSale = (input: CreateSaleInput) => api.post<SaleDetail>('/sales', input);
/** Máximo de filas por página que acepta la API. */
export const PAGE_SIZE = 100;

export const fetchSales = (locationId: number | null, from: string, to: string, page = 1) =>
  api.get<PaginatedResult<SaleListRow>>(`/sales${qs({ locationId, from, to, page, pageSize: PAGE_SIZE })}`);
export const fetchSale = (id: number) => api.get<SaleDetail>(`/sales/${id}`);
export const voidSale = (id: number, reason: string) => api.post<SaleDetail>(`/sales/${id}/void`, { reason });

// ── Pedidos ─────────────────────────────────────────────────────────────────

export const createOrder = (input: CreateOrderInput) => api.post<OrderDetail>('/orders', input);
export const fetchOrders = async (query: string) =>
  asArray<OrderSummaryRow>(await api.get<unknown>(`/orders?${query ? `${query}&` : ''}pageSize=${PAGE_SIZE}`));
export const fetchOrder = (id: number) => api.get<OrderDetail>(`/orders/${id}`);
export const changeOrderStatus = (id: number, input: OrderStatusInput) =>
  api.post<OrderDetail>(`/orders/${id}/status`, input);
export const addOrderPayment = (id: number, input: OrderPaymentInput) =>
  api.post<OrderDetail>(`/orders/${id}/payments`, input);
export const voidOrderPayment = (paymentId: number, reason: string) =>
  api.post<OrderDetail>(`/order-payments/${paymentId}/void`, { reason });

// ── Gastos ──────────────────────────────────────────────────────────────────

export interface ExpenseFilters {
  from: string;
  to: string;
  locationId: number | null;
  categoryId: number | null;
  page: number;
}

export const EXPENSES_PAGE_SIZE = 30;

export const fetchExpenses = (filters: ExpenseFilters) =>
  api.get<ExpenseListResult>(
    `/expenses${qs({ ...filters, pageSize: EXPENSES_PAGE_SIZE })}`,
  );
export const createExpense = (input: ExpenseInput) => api.post<Expense>('/expenses', input);
export const updateExpense = (id: number, input: ExpenseUpdateInput) => api.patch<Expense>(`/expenses/${id}`, input);
export const deleteExpense = (id: number) => api.delete<unknown>(`/expenses/${id}`);
export const fetchExpenseCategories = async () =>
  asArray<ExpenseCategoryNode>(await api.get<unknown>('/expense-categories'));
export const createExpenseCategory = (input: ExpenseCategoryInput) =>
  api.post<ExpenseCategory>('/expense-categories', input);
export const updateExpenseCategory = (id: number, input: ExpenseCategoryUpdateInput) =>
  api.patch<ExpenseCategory>(`/expense-categories/${id}`, input);

// ── Inventario (lectura) ────────────────────────────────────────────────────

export const fetchStock = async (locationId: number | null) =>
  asArray<StockRow>(await api.get<unknown>(`/inventory/stock${qs({ locationId })}`));

// ── Reportes ────────────────────────────────────────────────────────────────

const rq = (query: ReportQuery, extra: Record<string, string | number> = {}) =>
  qs({ from: query.from, to: query.to, locationId: query.locationId, ...extra });

export const fetchTodayReport = (locationId: number) =>
  api.get<TodayReport>(`/reports/today${qs({ locationId })}`);
export const fetchSummary = (q: ReportQuery) => api.get<ReportSummary>(`/reports/summary${rq(q)}`);
export const fetchTimeseries = (q: ReportQuery, granularity: ReportGranularity) =>
  api.get<TimeseriesReport>(`/reports/timeseries${rq(q, { granularity })}`);
export const fetchTopProducts = (q: ReportQuery) => api.get<TopProductsReport>(`/reports/top-products${rq(q)}`);
export const fetchByLocation = async (q: ReportQuery) =>
  asArray<LocationReportRow>(await api.get<unknown>(`/reports/by-location${rq(q)}`));
export const fetchDiscountsBySeller = async (q: ReportQuery) =>
  asArray<DiscountBySellerRow>(await api.get<unknown>(`/reports/discounts-by-seller${rq(q)}`));
export const fetchReceivables = (q: ReportQuery) => api.get<ReceivablesReport>(`/reports/receivables${rq(q)}`);
export const fetchByPayment = async (q: ReportQuery) =>
  asArray<SalesByPaymentRow>(await api.get<unknown>(`/reports/by-payment${rq(q)}`));
export const fetchExpensesByCategory = (q: ReportQuery) =>
  api.get<ExpensesByCategoryReport>(`/reports/expenses-by-category${rq(q)}`);
export const fetchNegativeStock = async (q: ReportQuery) =>
  asArray<NegativeStockRow>(await api.get<unknown>(`/reports/negative-stock${rq(q)}`));

export const deleteExpenseCategory = (id: number) => api.delete<unknown>(`/expense-categories/${id}`);
