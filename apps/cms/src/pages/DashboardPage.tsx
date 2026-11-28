import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, PackageX } from 'lucide-react';
import { formatPEN } from '@fa/shared';
import { OrderCard } from '../components/orders/OrderCard';
import { PageHeader } from '../components/ops/PageHeader';
import { QueryState, StatTile } from '../components/ops/shared';
import { SectionTitle } from '../components/ops/Stitched';
import { RankedBars } from '../components/reports/Bars';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { useAsync } from '../hooks/useAsync';
import { useActiveLocation, useToday } from '../lib/ops/hooks';
import { sortByUrgency, summarizeOrders } from '../lib/ops/orderView';
import { fetchByLocation, fetchNegativeStock, fetchOrders, fetchStock } from '../lib/opsApi';
import { LOW_STOCK_THRESHOLD } from '../lib/posCatalog';

const URGENT_ORDERS_SHOWN = 4;

/** / (admin): ingreso de hoy por puesto, pedidos pendientes con saldo y alertas de stock. */
export default function DashboardPage() {
  const today = useToday();
  const active = useActiveLocation();
  const range = useMemo(() => ({ from: today, to: today }), [today]);
  const byStall = useAsync(() => fetchByLocation(range), [range]);
  const orders = useAsync(() => fetchOrders('open=1'), []);
  const negative = useAsync(() => fetchNegativeStock(range), [range]);
  const stock = useAsync(() => fetchStock(null), []);

  const income = (byStall.data ?? []).reduce((sum, row) => sum + row.incomeCents, 0);
  const open = useMemo(() => sortByUrgency(orders.data ?? []), [orders.data]);
  const summary = useMemo(() => summarizeOrders(open, today), [open, today]);
  const lowCount = (stock.data ?? []).filter((row) => row.total > 0 && row.total <= LOW_STOCK_THRESHOLD).length;
  const stallName = (id: number) => active.locations.find((l) => l.id === id)?.name;

  return (
    <div className="grid gap-5">
      <PageHeader
        title="Inicio"
        subtitle="Cómo va el negocio hoy."
        actions={
          <>
            <Button asChild>
              <Link to="/pos">Vender</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to="/caja">Caja</Link>
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Ingresos de hoy" value={formatPEN(income)} />
        <StatTile label="Pedidos abiertos" value={String(summary.count)} hint={summary.overdueCount > 0 ? `${summary.overdueCount} atrasados` : undefined} />
        <StatTile label="Por cobrar" value={formatPEN(summary.balanceCents)} tone={summary.balanceCents > 0 ? 'warn' : 'default'} />
        <StatTile label="Stock negativo" value={String(negative.data?.length ?? 0)} hint={`${lowCount} con stock bajo`} tone={(negative.data?.length ?? 0) > 0 ? 'warn' : 'default'} />
      </div>

      <SectionTitle>Ingresos de hoy por puesto</SectionTitle>
      <QueryState loading={byStall.loading} error={byStall.error} onRetry={byStall.refetch} skeletonClass="h-24">
        <RankedBars
          rows={(byStall.data ?? []).map((row) => ({ key: String(row.locationId), label: row.name, value: row.incomeCents, hint: `Ventas ${formatPEN(row.salesCents)} · abonos ${formatPEN(row.orderPaymentsCents)}` }))}
          empty="Aún no hay ingresos hoy."
        />
      </QueryState>

      <SectionTitle aside={<Link to="/pedidos" className="inline-flex min-h-11 items-center gap-1 font-display text-sm font-extrabold uppercase text-[#0a6aa8]">Ver todos <ArrowRight className="size-4" aria-hidden="true" /></Link>}>
        Pedidos por entregar
      </SectionTitle>
      <QueryState loading={orders.loading} error={orders.error} onRetry={orders.refetch} skeletonClass="h-40">
        {open.length === 0 ? (
          <EmptyState title="No hay pedidos pendientes" />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {open.slice(0, URGENT_ORDERS_SHOWN).map((order) => (
              <OrderCard key={order.id} order={order} today={today} stallName={stallName(order.locationId)} />
            ))}
          </div>
        )}
      </QueryState>

      {(negative.data?.length ?? 0) > 0 && (
        <Link to="/reportes" className="flex min-h-14 items-center gap-3 rounded-xl border-2 border-[#0a6aa8]/30 bg-[#cfeafb] px-4 py-3 font-semibold text-[#08507f]">
          <PackageX className="size-6 shrink-0" aria-hidden="true" />
          Hay {negative.data?.length} variantes con stock negativo. Corrígelas con un ajuste de inventario.
        </Link>
      )}
    </div>
  );
}
