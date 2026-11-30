import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { formatPEN } from '@fa/shared';
import { OrderCard } from '../components/orders/OrderCard';
import { PageHeader } from '../components/ops/PageHeader';
import { QueryState, StallPicker, StatTile } from '../components/ops/shared';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { useAsync } from '../hooks/useAsync';
import { useActiveLocation, useToday } from '../lib/ops/hooks';
import { ORDER_FILTER_OPTIONS, ordersQuery, sortByUrgency, summarizeOrders, type OrderFilter } from '../lib/ops/orderView';
import { fetchOrders } from '../lib/opsApi';

/** /pedidos: pendientes con total, abonado, saldo y fecha de entrega; filtros por estado, puesto y búsqueda. */
export default function PedidosPage() {
  const active = useActiveLocation();
  const today = useToday();
  const [filter, setFilter] = useState<OrderFilter>('open');
  const [search, setSearch] = useState('');
  const [allStalls, setAllStalls] = useState(true);
  const locationId = active.isAdmin && allStalls ? null : active.locationId;
  const query = ordersQuery(filter, locationId, search);
  const result = useAsync(() => fetchOrders(query), [query]);

  const rows = useMemo(() => (filter === 'open' ? sortByUrgency(result.data ?? []) : (result.data ?? [])), [result.data, filter]);
  const summary = useMemo(() => summarizeOrders(rows, today), [rows, today]);
  const stallNames = useMemo(() => new Map(active.locations.map((location) => [location.id, location.name])), [active.locations]);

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
      {filter === 'open' && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatTile label="Pedidos abiertos" value={String(summary.count)} hint={summary.overdueCount > 0 ? `${summary.overdueCount} atrasados` : 'Ninguno atrasado'} />
          <StatTile label="Total" value={formatPEN(summary.totalCents)} />
          <StatTile label="Abonado" value={formatPEN(summary.paidCents)} />
          <StatTile label="Por cobrar" value={formatPEN(summary.balanceCents)} tone={summary.balanceCents > 0 ? 'warn' : 'default'} />
        </div>
      )}
      <div className="grid gap-3 md:grid-cols-[1fr_auto_auto]">
        <Select aria-label="Estado" value={filter} onValueChange={(value) => setFilter(value as OrderFilter)} options={ORDER_FILTER_OPTIONS.map((option) => ({ value: option.value, label: option.label }))} />
        <Input type="search" aria-label="Buscar pedido" placeholder="Código, cliente o teléfono" value={search} maxLength={20} onChange={(event) => setSearch(event.target.value)} className="min-h-12 md:w-72" />
        {active.isAdmin && (
          <Button variant="outline" size="lg" onClick={() => setAllStalls((current) => !current)} aria-pressed={allStalls}>
            {allStalls ? 'Todos los puestos' : (active.location?.name ?? 'Puesto')}
          </Button>
        )}
      </div>
      {active.isAdmin && !allStalls && <StallPicker active={active} />}
      <QueryState loading={result.loading} error={result.error} onRetry={result.refetch} skeletonClass="h-64">
        {rows.length === 0 ? (
          <EmptyState title="No hay pedidos con este filtro" description="Crea uno desde Vender: arma el ticket y toca «Convertir en pedido»." />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {rows.map((order) => (
              <OrderCard key={order.id} order={order} today={today} stallName={active.isAdmin ? stallNames.get(order.locationId) : undefined} />
            ))}
          </div>
        )}
      </QueryState>
    </div>
  );
}
