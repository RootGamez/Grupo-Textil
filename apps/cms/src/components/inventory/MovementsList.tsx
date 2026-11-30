import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { MOVEMENT_TYPE_LABELS, type InventoryMovementRow, type MovementType } from '@fa/shared';
import { useAsync } from '../../hooks/useAsync';
import { inventoryApi, MOVEMENTS_PAGE_SIZE } from '../../lib/inventoryApi';
import { cn } from '../../lib/utils';
import { AuditStamp } from '../common/AuditStamp';
import { Badge, type BadgeProps } from '../ui/badge';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { TableSkeleton } from '../ui/Skeleton';

const TYPE_VARIANT: Record<MovementType, NonNullable<BadgeProps['variant']>> = {
  production: 'success',
  sale: 'info',
  sale_void: 'muted',
  transfer_out: 'primary',
  transfer_in: 'primary',
  adjustment: 'warning',
  order_delivery: 'info',
  return: 'success',
};

function MovementItem({ movement }: { movement: InventoryMovementRow }) {
  const positive = movement.qtyDelta > 0;
  return (
    <li className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="font-medium text-ink">
          {movement.productName} <span className="text-text-muted">{movement.variantLabel || 'Única'}</span>
        </p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-muted">
          <Badge variant={TYPE_VARIANT[movement.type]}>{MOVEMENT_TYPE_LABELS[movement.type]}</Badge>
          <span>{movement.locationName}</span>
        </p>
        <AuditStamp record={{ createdAt: movement.createdAt, createdByName: movement.userName }} gender="m" className="mt-0.5" />
        {movement.note && <p className="mt-1 text-sm text-ink">“{movement.note}”</p>}
      </div>
      <strong className={cn('shrink-0 font-display text-2xl tabular-nums', positive ? 'text-success' : 'text-destructive')}>
        {positive ? '+' : ''}
        {movement.qtyDelta}
      </strong>
    </li>
  );
}

interface MovementsListProps {
  locationId: number | undefined;
  variantId?: number | undefined;
  /** Si se indica sin `variantId`, lista los movimientos de todas las tallas del producto. */
  productId?: number | undefined;
}

/** Libro mayor de movimientos (más reciente primero), con paginación. */
export function MovementsList({ locationId, variantId, productId }: MovementsListProps) {
  const [page, setPage] = useState(1);
  const { data, loading, error, refetch } = useAsync(
    () => inventoryApi.movements({ locationId, variantId, productId, page }),
    [locationId, variantId, productId, page],
  );
  const totalPages = data ? Math.max(1, Math.ceil(data.total / MOVEMENTS_PAGE_SIZE)) : 1;

  if (loading && !data) return <TableSkeleton rows={6} />;
  if (error) return <ErrorState message={error} onRetry={refetch} />;
  if (!data || data.items.length === 0) return <EmptyState title="Sin movimientos" description="Aquí aparecerán las ventas, ingresos, traslados y ajustes." />;

  return (
    <div className="flex flex-col gap-3">
      <ul className="divide-y divide-border rounded-lg border border-border bg-white px-4">
        {data.items.map((movement) => (
          <MovementItem key={movement.id} movement={movement} />
        ))}
      </ul>
      {totalPages > 1 && (
        <nav aria-label="Paginación" className="flex items-center justify-between gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            <ChevronLeft aria-hidden="true" />
            Más recientes
          </Button>
          <span className="text-sm text-text-muted">
            Página {page} de {totalPages}
          </span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
            Más antiguos
            <ChevronRight aria-hidden="true" />
          </Button>
        </nav>
      )}
    </div>
  );
}
