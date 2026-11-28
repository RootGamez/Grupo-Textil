import type {
  OrderDto,
  OrderStatus,
  PaginatedResult,
  Size,
  User,
  WhatsappConfig,
} from '@fa/shared';
import type { CategoryWithPrices, MenuItemDetailAdmin, MenuItemWithCover } from '../lib/adminTypes';
import { api } from '../lib/api';
import { useAsync } from './useAsync';

export function useCategories() {
  return useAsync<CategoryWithPrices[]>(() => api.get('/categories'), []);
}

export function useSizes() {
  return useAsync<Size[]>(() => api.get('/sizes'), []);
}

export function useMenuItems(params: { categoryId?: number; search?: string; page?: number }) {
  const query = new URLSearchParams();
  if (params.categoryId) query.set('categoryId', String(params.categoryId));
  if (params.search) query.set('search', params.search);
  if (params.page) query.set('page', String(params.page));
  const qs = query.toString();

  return useAsync<PaginatedResult<MenuItemWithCover>>(
    () => api.get(`/menu-items${qs ? `?${qs}` : ''}`),
    [params.categoryId, params.search, params.page],
  );
}

export function useMenuItemDetail(idOrSlug: string | undefined) {
  return useAsync<MenuItemDetailAdmin>(() => {
    if (!idOrSlug) return Promise.reject(new Error('id requerido'));
    return api.get(`/menu-items/${idOrSlug}`);
  }, [idOrSlug]);
}

export function useWhatsappConfig() {
  return useAsync<WhatsappConfig>(() => api.get('/whatsapp'), []);
}

export function useUsers() {
  return useAsync<User[]>(() => api.get('/users'), []);
}

export function useOrders(params: { status?: OrderStatus; page?: number; pageSize?: number }) {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.page) query.set('page', String(params.page));
  if (params.pageSize) query.set('pageSize', String(params.pageSize));
  const qs = query.toString();

  return useAsync<PaginatedResult<OrderDto>>(
    () => api.get(`/orders${qs ? `?${qs}` : ''}`),
    [params.status, params.page, params.pageSize],
  );
}
