import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatPEN, type SaleDetail } from '@fa/shared';
import { PageHeader } from '../components/ops/PageHeader';
import { QueryState, StallPicker, StatTile } from '../components/ops/shared';
import { SectionTitle } from '../components/ops/Stitched';
import { SaleDetailDialog } from '../components/pos/SaleDetailDialog';
import { SalesList } from '../components/pos/SalesList';
import { RankedBars } from '../components/reports/Bars';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { useAsync } from '../hooks/useAsync';
import { useActiveLocation, useCurrentSession, usePaymentMethods, useToday } from '../lib/ops/hooks';
import type { SaleListRow } from '../lib/ops/types';
import { fetchSale, fetchSales, fetchTodayReport } from '../lib/opsApi';
import { toastError } from '../store/toastStore';

/** /hoy: ingreso del día del puesto (ventas + abonos). El vendedor no ve gastos ni utilidad. */
export default function TodayIncomePage() {
  const active = useActiveLocation();
  const today = useToday();
  const { methods } = usePaymentMethods();
  const session = useCurrentSession(active.locationId);
  const [selected, setSelected] = useState<SaleDetail | null>(null);
  const report = useAsync(
    () => (active.locationId === null ? Promise.resolve(null) : fetchTodayReport(active.locationId)),
    [active.locationId],
  );
  const sales = useAsync(
    () => (active.locationId === null ? Promise.resolve(null) : fetchSales(active.locationId, today, today)),
    [active.locationId, today],
  );

  const open = async (row: SaleListRow) => {
    try {
      setSelected(await fetchSale(row.id));
    } catch (error) {
      toastError(error instanceof Error ? error.message : 'No se pudo abrir la venta');
    }
  };
  const canVoid = selected !== null && (active.isAdmin || (session.data?.id !== undefined && selected.sessionId === session.data.id));
  const data = report.data;

  return (
    <div className="mx-auto grid max-w-2xl gap-4">
      <PageHeader title="Hoy" subtitle={active.location?.name} actions={<StallPicker active={active} />} />
      <QueryState loading={active.loading || report.loading} error={active.error ?? report.error} onRetry={() => { active.retry(); report.refetch(); }} skeletonClass="h-40">
        {data && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <StatTile label="Ingreso de hoy" value={formatPEN(data.incomeCents)} hint={`${data.salesCount} ventas`} />
              <StatTile label="Ticket promedio" value={data.averageTicketCents === null ? '—' : formatPEN(data.averageTicketCents)} />
              <StatTile label="Ventas" value={formatPEN(data.salesCents)} />
              <StatTile label="Abonos de pedidos" value={formatPEN(data.orderPaymentsCents)} />
            </div>
            <SectionTitle>Por método de pago</SectionTitle>
            <RankedBars rows={data.byPayment.map((row) => ({ key: row.paymentMethod, label: row.label, value: row.totalCents, hint: `${row.count} cobros` }))} empty="Todavía no hay cobros hoy." />
          </>
        )}
      </QueryState>
      {session.data === null && (
        <Button asChild size="lg">
          <Link to="/caja">Abre la caja para vender</Link>
        </Button>
      )}
      <SectionTitle>Ventas de hoy</SectionTitle>
      <QueryState loading={sales.loading} error={sales.error} onRetry={sales.refetch} skeletonClass="h-32">
        {sales.data && sales.data.items.length > 0 ? <SalesList sales={sales.data.items} methods={methods} onOpen={open} /> : <EmptyState title="Todavía no hay ventas hoy" />}
      </QueryState>
      <SaleDetailDialog sale={selected} canVoid={canVoid} onClose={() => setSelected(null)} onVoided={(voided) => { setSelected(voided); report.refetch(); sales.refetch(); }} />
    </div>
  );
}
