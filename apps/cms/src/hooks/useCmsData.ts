import { useEffect, useState } from 'react';
import type { CategoryKind, QuoteStatus } from '@fa/shared';
import { locationsApi, quotesApi, settingsApi, usersApi, whatsappApi } from '../lib/adminApi';
import { categoriesApi, fabricsApi, productsApi, servicesApi, type CatalogListParams } from '../lib/catalogApi';
import { customersApi } from '../lib/customersApi';
import { inventoryApi } from '../lib/inventoryApi';
import { useAsync } from './useAsync';

/** Lecturas del CMS (catálogo, puestos, usuarios, clientes, stock): cada hook devuelve `{ data, loading, error, refetch }`. */

export const useCategories = (kind?: CategoryKind) => useAsync(() => categoriesApi.list(kind), [kind]);

export const useProducts = (params: CatalogListParams) =>
  useAsync(() => productsApi.list(params), [params.search, params.categoryId, params.active]);

export const useServices = (params: CatalogListParams) =>
  useAsync(() => servicesApi.list(params), [params.search, params.categoryId, params.active]);

export const useFabrics = () => useAsync(() => fabricsApi.list(), []);

export const useUsers = () => useAsync(() => usersApi.list(), []);

export const useLocations = () => useAsync(() => locationsApi.list(), []);

export const useWhatsappConfig = () => useAsync(() => whatsappApi.get(), []);

export const useBusinessSettings = () => useAsync(() => settingsApi.get(), []);

export const useQuotes = (status?: QuoteStatus) => useAsync(() => quotesApi.list(status), [status]);

export const useCustomers = (search: string, page: number) =>
  useAsync(() => customersApi.list(search || undefined, page), [search, page]);

export const useCustomer = (id: number) => useAsync(() => customersApi.get(id), [id]);

/** `locationId` indefinido = todos los puestos (solo owner/admin). */
export const useStock = (locationId: number | undefined) =>
  useAsync(() => inventoryApi.stock(locationId), [locationId]);

/** Valor con retraso: evita una petición por cada tecla en los buscadores. */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}
