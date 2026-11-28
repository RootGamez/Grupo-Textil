/**
 * Clientes (CRM básico). Contrato real de apps/api/src/routes/customers.ts:
 *   · GET /customers?search=&page=&pageSize= → PaginatedResult<Customer> (busca por nombre, teléfono, documento, organización)
 *   · GET /customers/:id → CustomerDetail { customer, sales, orders, balanceCents } (últimas 50; el vendedor solo ve las de su puesto)
 */
import type {
  Customer,
  CustomerInput,
  CustomerUpdateInput,
  OrderSummaryRow,
  PaginatedResult,
} from '@fa/shared';
import { api, buildQuery } from './api';

/** Venta resumida para la ficha del cliente (definida en la API, no en @fa/shared). */
export interface CustomerSaleRow {
  id: number;
  receiptNumber: string;
  locationId: number;
  createdAt: string;
  totalCents: number;
  voidedAt: string | null;
}

export interface CustomerDetail {
  customer: Customer;
  sales: CustomerSaleRow[];
  orders: OrderSummaryRow[];
  /** Saldo por cobrar de los pedidos abiertos (pendiente, en producción, listo). */
  balanceCents: number;
}

export const CUSTOMERS_PAGE_SIZE = 30;

export const customersApi = {
  list: (search: string | undefined, page = 1) =>
    api.get<PaginatedResult<Customer>>(`/customers${buildQuery({ search, page, pageSize: CUSTOMERS_PAGE_SIZE })}`),
  get: (id: number) => api.get<CustomerDetail>(`/customers/${id}`),
  create: (input: CustomerInput) => api.post<Customer>('/customers', input),
  update: (id: number, input: CustomerUpdateInput) => api.patch<Customer>(`/customers/${id}`, input),
};
