/** Carga independiente de cada reporte: si uno falla, el resto de la pantalla sigue. */
import { autoGranularity, type ReportQuery } from '@fa/shared';
import { useAsync } from '../../hooks/useAsync';
import {
  fetchByLocation,
  fetchByPayment,
  fetchDiscountsBySeller,
  fetchExpensesByCategory,
  fetchNegativeStock,
  fetchReceivables,
  fetchSummary,
  fetchTimeseries,
  fetchTopProducts,
} from '../opsApi';

export function useReports(query: ReportQuery) {
  const key = [query.from, query.to, query.locationId];
  return {
    summary: useAsync(() => fetchSummary(query), key),
    series: useAsync(() => fetchTimeseries(query, autoGranularity(query)), key),
    top: useAsync(() => fetchTopProducts(query), key),
    byLocation: useAsync(() => fetchByLocation(query), key),
    discounts: useAsync(() => fetchDiscountsBySeller(query), key),
    receivables: useAsync(() => fetchReceivables(query), key),
    byPayment: useAsync(() => fetchByPayment(query), key),
    expenses: useAsync(() => fetchExpensesByCategory(query), key),
    negative: useAsync(() => fetchNegativeStock(query), key),
  };
}
