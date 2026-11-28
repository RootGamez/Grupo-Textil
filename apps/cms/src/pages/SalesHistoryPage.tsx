import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatPEN, todayLocal, type PaginatedResult, type SaleDetail } from '@fa/shared';
import { PageHeader } from '../components/ops/PageHeader';
import { QueryState, StallPicker, StatTile } from '../components/ops/shared';
import { SaleDetailDialog } from '../components/pos/SaleDetailDialog';
import { SalesList } from '../components/pos/SalesList';
import { Button } from '../components/ui/Button';
import { DateRangePicker, type DateRange } from '../components/ui/DateRangePicker';
import { EmptyState } from '../components/ui/EmptyState';
import { useAsync } from '../hooks/useAsync';
import { toastError } from '../store/toastStore';
import { useActiveLocation, useCurrentSession, usePaymentMethods } from '../lib/ops/hooks';
import type { SaleListRow } from '../lib/ops/types';
import { fetchSale, fetchSales } from '../lib/opsApi';

/** /ventas: historial por día o rango; abrir una venta muestra su nota y permite anularla. */
export default function SalesHistoryPage() {
  const active = useActiveLocation();
  const { methods } = usePaymentMethods();
  const session = useCurrentSession(active.locationId);
  const [range, setRange] = useState<DateRange>(() => ({ from: todayLocal(), to: todayLocal() }));
  const [page, setPage] = useState(1);
  const [extra, setExtra] = useState<SaleListRow[]>([]);
  const [selected, setSelected] = useState<SaleDetail | null>(null);

  // Admin ve el puesto elegido; el vendedor queda fijado por la API a su puesto.
  const scope = active.locationId;
  const result = useAsync<PaginatedResult<SaleListRow>>(
    () => fetchSales(scope, range.from, range.to, page),
    [scope, range.from, range.to, page],
  );

  useEffect(() => {
    setPage(1);
    setExtra([]);
  }, [scope, range.from, range.to]);

  const sales = useMemo(() => [...extra, ...(result.data?.items ?? [])], [extra, result.data]);
  const live = sales.filter((sale) => sale.voidedAt === null);
  const total = live.reduce((sum, sale) => sum + sale.totalCents, 0);
  const hasMore = (result.data?.total ?? 0) > extra.length + (result.data?.items.length ?? 0);

  const open = useCallback(async (row: SaleListRow) => {
    try {
      setSelected(await fetchSale(row.id));
    } catch (error) {
      toastError(error instanceof Error ? error.message : 'No se pudo abrir la venta');
    }
  }, []);

  const loadMore = () => {
    setExtra(sales);
    setPage((current) => current + 1);
  };

  const canVoid = (sale: SaleDetail) => active.isAdmin || (session.data?.id !== undefined && sale.sessionId === session.data.id);

  return (
    <div className="grid gap-4">
      <PageHeader title="Ventas" subtitle="Toca una venta para ver su nota, imprimirla o anularla." actions={<StallPicker active={active} />} />
      <DateRangePicker label="Fechas" value={range} onValueChange={setRange} max={todayLocal()} />
      <div className="grid grid-cols-2 gap-3">
        <StatTile label="Ventas" value={String(live.length)} hint={sales.length > live.length ? `${sales.length - live.length} anuladas` : undefined} />
        <StatTile label="Total vendido" value={formatPEN(total)} />
      </div>
      <QueryState loading={result.loading && sales.length === 0} error={result.error} onRetry={result.refetch} skeletonClass="h-64">
        {sales.length === 0 ? (
          <EmptyState title="No hay ventas en estas fechas" />
        ) : (
          <SalesList sales={sales} methods={methods} onOpen={open} />
        )}
      </QueryState>
      {hasMore && (
        <Button variant="outline" size="lg" loading={result.loading} onClick={loadMore}>
          Cargar más
        </Button>
      )}
      <SaleDetailDialog
        sale={selected}
        canVoid={selected !== null && canVoid(selected)}
        customerPhone={undefined}
        onClose={() => setSelected(null)}
        onVoided={(voided) => {
          setSelected(voided);
          result.refetch();
        }}
      />
    </div>
  );
}
