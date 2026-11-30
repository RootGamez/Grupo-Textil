import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { formatPEN, type OrderStatus, type OrderSummaryRow } from '@fa/shared';
import { OrdersBoard } from '../components/orders/OrdersBoard';
import { PageHeader } from '../components/ops/PageHeader';
import { QueryState, StallPicker } from '../components/ops/shared';
import { Stitched } from '../components/ops/Stitched';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAsync } from '../hooks/useAsync';
import { useActiveLocation, useToday } from '../lib/ops/hooks';
import { boardSummary, groupByStatus, ordersQuery, withStatus } from '../lib/ops/orderView';
import { fetchOrders } from '../lib/opsApi';
import { cn } from '../lib/utils';
import { useSessionStore } from '../store/sessionStore';

/** Abiertos (pendiente, producción, listo) + los últimos entregados y cancelados, en una sola carga. */
async function fetchBoard(locationId: number | null, search: string): Promise<OrderSummaryRow[]> {
  const [open, delivered, cancelled] = await Promise.all([
    fetchOrders(ordersQuery('open', locationId, search)),
    fetchOrders(ordersQuery('delivered', locationId, search)),
    fetchOrders(ordersQuery('cancelled', locationId, search)),
  ]);
  return [...open, ...delivered, ...cancelled];
}

function SummaryCell({ label, value, tone, className }: { label: string; value: string; tone?: 'bad' | 'warn'; className?: string }) {
  return (
    <div className={cn('min-w-0 px-3 py-2.5', className)}>
      <p className="font-display text-xs font-bold uppercase tracking-[0.1em] text-text-muted">{label}</p>
      <p
        className={cn(
          'font-display text-2xl font-extrabold leading-tight tabular-nums text-[#0a6aa8]',
          tone === 'bad' && 'text-red-700',
          tone === 'warn' && 'text-amber-800',
        )}
      >
        {value}
      </p>
    </div>
  );
}

/** /pedidos: tablero por estado (pestañas en celular, columnas en escritorio) con resumen de atrasos y saldo. */
export default function PedidosPage() {
  const active = useActiveLocation();
  const today = useToday();
  const role = useSessionStore((state) => state.user?.role);
  const [search, setSearch] = useState('');
  const [allStalls, setAllStalls] = useState(true);
  const locationId = active.isAdmin && allStalls ? null : active.locationId;
  const result = useAsync(() => fetchBoard(locationId, search), [locationId, search]);

  // Copia local para mover tarjetas de columna al instante tras cambiar de estado.
  const [orders, setOrders] = useState<OrderSummaryRow[]>([]);
  useEffect(() => {
    if (result.data) setOrders(result.data);
  }, [result.data]);

  const groups = useMemo(() => groupByStatus(orders), [orders]);
  const summary = useMemo(() => boardSummary(orders, today), [orders, today]);
  const stallNames = useMemo(() => new Map(active.locations.map((location) => [location.id, location.name])), [active.locations]);
  const onStatusChanged = (id: number, status: OrderStatus) => setOrders((current) => withStatus(current, id, status));

  return (
    <div className="grid gap-4">
      <PageHeader
        title="Pedidos"
        subtitle="Confecciones con adelanto: cobra el saldo antes de entregar."
        actions={
          <Button asChild variant="success">
            <Link to="/pos">
              <Plus aria-hidden="true" /> Nuevo pedido
            </Link>
          </Button>
        }
      />
      <Stitched className="grid grid-cols-[1fr_1fr_1.7fr] divide-x-2 divide-dashed divide-[#0a6aa8]/25" aria-label="Resumen de pedidos abiertos">
        <SummaryCell label="Abiertos" value={String(summary.openCount)} />
        <SummaryCell label="Atrasados" value={String(summary.overdueCount)} tone={summary.overdueCount > 0 ? 'bad' : undefined} />
        <SummaryCell label="Por cobrar" value={formatPEN(summary.balanceCents)} tone={summary.balanceCents > 0 ? 'warn' : undefined} />
      </Stitched>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 md:gap-3">
        <Input type="search" aria-label="Buscar pedido" placeholder="Código o cliente" value={search} maxLength={20} onChange={(event) => setSearch(event.target.value)} className="min-h-12" />
        {active.isAdmin && (
          <Button variant="outline" size="md" onClick={() => setAllStalls((current) => !current)} aria-pressed={allStalls}>
            {allStalls ? (
              <>
                Todos<span className="hidden sm:inline"> los puestos</span>
              </>
            ) : (
              (active.location?.name ?? 'Puesto')
            )}
          </Button>
        )}
      </div>
      {active.isAdmin && !allStalls && <StallPicker active={active} />}
      <QueryState loading={result.loading && !result.data} error={result.error} onRetry={result.refetch} skeletonClass="h-64">
        <OrdersBoard
          groups={groups}
          today={today}
          role={role}
          stallNames={stallNames}
          showStall={active.isAdmin}
          onStatusChanged={onStatusChanged}
        />
      </QueryState>
    </div>
  );
}
