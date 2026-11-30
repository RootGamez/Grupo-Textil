/**
 * Inventario. Contrato real de apps/api/src/routes/inventory*.ts:
 *   · GET /inventory/stock?locationId= → StockRow[] (el vendedor recibe solo su puesto; `byLocation` por id de puesto)
 *   · GET /inventory/movements?productId=&variantId=&locationId=&page=&pageSize= → PaginatedResult<InventoryMovementRow>
 *   · POST production | transfers | adjustments | returns (solo admin/owner) → 201 InventoryWriteResponse
 */
import type {
  AdjustmentInput,
  InventoryMovementRow,
  PaginatedResult,
  ProductionInput,
  ReturnInput,
  StockRow,
  TransferInput,
} from '@fa/shared';
import { api, buildQuery } from './api';

/** Resultado de una escritura: cuántos movimientos se insertaron (definido en la API). */
export interface InventoryWriteResponse {
  count: number;
  transferId?: string;
}

export interface MovementFilters {
  productId?: number;
  variantId?: number;
  locationId?: number;
  page?: number;
  pageSize?: number;
}

export const MOVEMENTS_PAGE_SIZE = 30;

export const inventoryApi = {
  stock: (locationId?: number) => api.get<StockRow[]>(`/inventory/stock${buildQuery({ locationId })}`),
  movements: (filters: MovementFilters = {}) =>
    api.get<PaginatedResult<InventoryMovementRow>>(
      `/inventory/movements${buildQuery({ pageSize: MOVEMENTS_PAGE_SIZE, ...filters })}`,
    ),
  production: (input: ProductionInput) => api.post<InventoryWriteResponse>('/inventory/production', input),
  transfer: (input: TransferInput) => api.post<InventoryWriteResponse>('/inventory/transfers', input),
  adjustment: (input: AdjustmentInput) => api.post<InventoryWriteResponse>('/inventory/adjustments', input),
  returns: (input: ReturnInput) => api.post<InventoryWriteResponse>('/inventory/returns', input),
};
