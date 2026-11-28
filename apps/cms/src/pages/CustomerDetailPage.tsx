import { useState } from 'react';
import { canManageBusiness } from '../lib/roles';
import { useSessionStore } from '../store/sessionStore';
import { Link, useParams } from 'react-router-dom';
import { Pencil, Phone } from 'lucide-react';
import { ORDER_STATUS_LABELS, formatPEN, type OrderStatus } from '@fa/shared';
import { useCustomer, useLocations } from '../hooks/useCmsData';
import { formatDateTime, formatLocalDate } from '../lib/format';
import { CUSTOMER_TYPE_LABELS, CustomerFormDialog } from '../components/customers/CustomerFormDialog';
import { Badge, type BadgeProps } from '../components/ui/badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/card';
import { ErrorState } from '../components/ui/ErrorState';
import { PageHeader } from '../components/ui/PageHeader';
import { Section } from '../components/ui/Section';
import { Skeleton } from '../components/ui/Skeleton';

const ORDER_VARIANT: Record<OrderStatus, NonNullable<BadgeProps['variant']>> = {
  pending: 'info',
  in_production: 'primary',
  ready: 'success',
  delivered: 'muted',
  cancelled: 'danger',
};

function CustomerDetail({ id }: { id: number }) {
  const { data, loading, error, refetch } = useCustomer(id);
  const { data: locations = [] } = useLocations();
  const [editing, setEditing] = useState(false);
  // Editar clientes es de admin/owner (la API responde 403 a un vendedor).
  const canEdit = canManageBusiness(useSessionStore((state) => state.user?.role));

  if (loading && !data) return <Skeleton className="h-80 w-full" />;
  if (error || !data) return <ErrorState message={error ?? 'No encontramos este cliente'} onRetry={refetch} />;

  const { customer, sales, orders, balanceCents } = data;
  const placeName = (locationId: number) => locations.find((l) => l.id === locationId)?.name ?? '';

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={customer.name}
        backTo={{ to: '/clientes', label: 'Clientes' }}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Badge variant="info">{CUSTOMER_TYPE_LABELS[customer.type]}</Badge>
            {customer.organization && <span>{customer.organization}</span>}
            {customer.phone && (
              <a className="inline-flex min-h-11 items-center gap-1 font-medium text-blue-d hover:underline" href={`tel:${customer.phone.replace(/\s/g, '')}`}>
                <Phone className="size-4" aria-hidden="true" />
                {customer.phone}
              </a>
            )}
            {customer.documentNumber && <span>{customer.documentNumber.length === 11 ? 'RUC' : 'DNI'} {customer.documentNumber}</span>}
          </span>
        }
        actions={
          canEdit ? (
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil aria-hidden="true" />
              Editar
            </Button>
          ) : undefined
        }
      />

      <Card className={`gap-1 p-4 ${balanceCents > 0 ? 'border-destructive' : ''}`}>
        <p className="text-sm font-bold uppercase tracking-wider text-text-muted">Saldo por cobrar</p>
        <p className={`font-display text-4xl font-extrabold tabular-nums ${balanceCents > 0 ? 'text-destructive' : 'text-navy'}`}>{formatPEN(balanceCents)}</p>
        <p className="text-sm text-text-muted">{balanceCents > 0 ? 'De sus pedidos abiertos.' : 'Sin deuda pendiente.'}</p>
      </Card>

      {customer.notes && (
        <Section title="Notas">
          <p className="whitespace-pre-wrap text-ink">{customer.notes}</p>
        </Section>
      )}

      <Section title="Pedidos" description="Los 50 más recientes.">
        {orders.length === 0 ? (
          <p className="text-sm text-text-muted">Todavía no tiene pedidos.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {orders.map((order) => (
              <li key={order.id}>
                <Link to={`/pedidos/${order.id}`} className="flex min-h-14 flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-white p-3 hover:bg-muted">
                  <span className="flex flex-wrap items-center gap-2">
                    <strong className="font-display text-lg tracking-wide text-navy">{order.code}</strong>
                    <Badge variant={ORDER_VARIANT[order.status]}>{ORDER_STATUS_LABELS[order.status]}</Badge>
                    {order.dueDate && <span className="text-sm text-text-muted">Entrega {formatLocalDate(order.dueDate)}</span>}
                  </span>
                  <span className="text-right text-sm tabular-nums">
                    <strong className="text-ink">{formatPEN(order.totalCents)}</strong>
                    {order.balanceCents > 0 && order.status !== 'cancelled' && order.status !== 'delivered' && (
                      <span className="block font-medium text-destructive">Debe {formatPEN(order.balanceCents)}</span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Ventas" description="Las 50 más recientes.">
        {sales.length === 0 ? (
          <p className="text-sm text-text-muted">Todavía no tiene ventas a su nombre.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-md border border-border bg-white">
            {sales.map((sale) => (
              <li key={sale.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                <span>
                  <strong className="font-display text-lg tracking-wide text-navy">{sale.receiptNumber}</strong>
                  {sale.voidedAt && <Badge variant="danger" className="ml-2">Anulada</Badge>}
                  <span className="block text-sm text-text-muted">
                    {formatDateTime(sale.createdAt)} · {placeName(sale.locationId)}
                  </span>
                </span>
                <strong className={`tabular-nums ${sale.voidedAt ? 'text-text-muted line-through' : 'text-ink'}`}>{formatPEN(sale.totalCents)}</strong>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {canEdit && editing && <CustomerFormDialog customer={customer} onClose={() => setEditing(false)} onSaved={refetch} />}
    </div>
  );
}

export default function CustomerDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const numeric = Number(id);
  if (!Number.isInteger(numeric) || numeric <= 0) return <ErrorState message="El enlace del cliente no es válido" />;
  return <CustomerDetail id={numeric} />;
}
