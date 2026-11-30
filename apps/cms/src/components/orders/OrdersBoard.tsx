import { useId, useState } from 'react';
import { PackageOpen } from 'lucide-react';
import type { OrderStatus, Role } from '@fa/shared';
import { defaultBoardStatus, type OrdersByStatus } from '../../lib/ops/orderView';
import { BOARD_STATUSES, ORDER_STATUS_STYLE, orderStatusLabel } from '../../lib/orderStatus';
import { cn } from '../../lib/utils';
import { Button } from '../ui/Button';
import { OrderCard } from './OrderCard';

const PAGE = 20;

const EMPTY_TEXT: Record<OrderStatus, string> = {
  pending: 'No hay pedidos pendientes.',
  in_production: 'Nada en producción.',
  ready: 'No hay pedidos listos para entregar.',
  delivered: 'Aún no hay entregas.',
  cancelled: 'No hay pedidos cancelados.',
};

interface OrdersBoardProps {
  groups: OrdersByStatus;
  today: string;
  role: Role | undefined;
  stallNames: ReadonlyMap<number, string>;
  showStall: boolean;
  onStatusChanged: (id: number, status: OrderStatus) => void;
}

/**
 * Tablero de pedidos. Celular: pestañas fijas con contador por estado y una
 * sola columna visible (sin scroll horizontal). Escritorio (lg): columnas lado
 * a lado. Es un único árbol DOM: las columnas inactivas solo se ocultan en móvil.
 */
export function OrdersBoard({ groups, today, role, stallNames, showStall, onStatusChanged }: OrdersBoardProps) {
  const baseId = useId();
  const [chosen, setChosen] = useState<OrderStatus | null>(null);
  const [limits, setLimits] = useState<Partial<Record<OrderStatus, number>>>({});
  const active = chosen ?? defaultBoardStatus(groups);

  return (
    <div className="grid gap-3">
      <div
        role="tablist"
        aria-label="Estado del pedido"
        className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 -mx-4 grid grid-cols-5 gap-1 border-b-2 border-dashed border-[#0a6aa8]/30 bg-background/95 px-3 py-2 backdrop-blur lg:hidden"
      >
        {BOARD_STATUSES.map((status) => {
          const style = ORDER_STATUS_STYLE[status];
          const selected = status === active;
          const Icon = style.icon;
          return (
            <button
              key={status}
              type="button"
              role="tab"
              id={`${baseId}-tab-${status}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${status}`}
              onClick={() => setChosen(status)}
              className={cn(
                'flex min-h-14 min-w-0 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border-2 px-0.5 py-1 transition-colors',
                selected ? style.tabActive : 'border-transparent text-text-muted hover:bg-muted',
              )}
            >
              <span className="flex items-center gap-1">
                <Icon className="size-3.5" aria-hidden="true" />
                <span
                  className={cn(
                    'min-w-6 rounded-full px-1.5 text-center font-display text-sm font-extrabold tabular-nums leading-5',
                    groups[status].length > 0 ? style.count : 'bg-muted text-text-muted',
                  )}
                >
                  {groups[status].length}
                </span>
              </span>
              <span className="max-w-full truncate font-display text-[11px] font-bold uppercase leading-none tracking-wide">{style.shortLabel}</span>
            </button>
          );
        })}
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[repeat(3,minmax(0,1.35fr))_repeat(2,minmax(0,1fr))]">
        {BOARD_STATUSES.map((status) => {
          const style = ORDER_STATUS_STYLE[status];
          const Icon = style.icon;
          const rows = groups[status];
          const limit = limits[status] ?? PAGE;
          const visible = rows.slice(0, limit);
          const compact = status === 'delivered' || status === 'cancelled';
          return (
            <section
              key={status}
              role="tabpanel"
              id={`${baseId}-panel-${status}`}
              aria-labelledby={`${baseId}-tab-${status}`}
              aria-label={orderStatusLabel(status)}
              className={cn('min-w-0 gap-3', status === active ? 'grid' : 'hidden lg:grid')}
            >
              <h2
                className={cn(
                  'hidden items-center gap-2 rounded-lg border-2 px-3 py-2 font-display text-sm font-extrabold uppercase tracking-wide lg:flex',
                  style.columnHead,
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{style.shortLabel}</span>
                <span className={cn('rounded-full px-2 text-center text-sm tabular-nums leading-5', style.count)}>{rows.length}</span>
              </h2>
              {rows.length === 0 ? (
                <div className="flex flex-col items-center gap-2 rounded-xl border-2 border-dashed border-[#0a6aa8]/25 px-3 py-10 text-center text-sm text-text-muted">
                  <PackageOpen className="size-6" aria-hidden="true" />
                  {EMPTY_TEXT[status]}
                </div>
              ) : (
                visible.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    today={today}
                    role={role}
                    compact={compact}
                    stallName={showStall ? stallNames.get(order.locationId) : undefined}
                    onStatusChanged={onStatusChanged}
                  />
                ))
              )}
              {rows.length > visible.length && (
                <Button variant="outline" size="sm" onClick={() => setLimits((current) => ({ ...current, [status]: limit + PAGE }))}>
                  Ver más ({rows.length - visible.length})
                </Button>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
