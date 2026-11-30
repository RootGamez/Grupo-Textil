import { Link } from 'react-router-dom';
import { AlarmClock, CalendarClock, CheckCircle2 } from 'lucide-react';
import { formatPEN, type OrderStatus, type OrderSummaryRow, type Role } from '@fa/shared';
import { dueLabel, dueState, OPEN_STATUSES } from '../../lib/ops/orderView';
import { ORDER_STATUS_STYLE } from '../../lib/orderStatus';
import { cn } from '../../lib/utils';
import { AuditStamp } from '../common/AuditStamp';
import { StatusTag } from '../ops/StatusTag';
import { Stitched } from '../ops/Stitched';
import { OrderQuickActions } from './OrderQuickActions';

interface OrderCardProps {
  order: OrderSummaryRow;
  today: string;
  role?: Role;
  stallName?: string;
  /** Tarjeta angosta (columna de escritorio): apila dinero y fecha. */
  compact?: boolean;
  onStatusChanged?: (id: number, status: OrderStatus) => void;
}

function DueLine({ order, today }: { order: OrderSummaryRow; today: string }) {
  const due = dueState(order.dueDate, today);
  const overdue = due === 'overdue';
  const urgent = overdue || due === 'today';
  const Icon = urgent ? AlarmClock : CalendarClock;
  const text = due === 'today' ? 'Vence hoy' : overdue ? `Atrasado · ${dueLabel(order.dueDate, today)}` : dueLabel(order.dueDate, today);
  return (
    <p
      className={cn(
        'inline-flex w-fit max-w-full items-center gap-1.5 rounded-md px-2 py-1 text-sm',
        overdue && 'bg-red-100 font-bold text-red-800',
        due === 'today' && 'bg-amber-100 font-bold text-amber-900',
        !urgent && 'px-0 text-text-muted',
      )}
    >
      <Icon className="size-4 shrink-0" aria-hidden="true" />
      <span className="min-w-0">{text}</span>
    </p>
  );
}

function Money({ order }: { order: OrderSummaryRow }) {
  const balance = Math.max(0, order.balanceCents);
  const cancelled = order.status === 'cancelled';
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t-2 border-dashed border-[#0a6aa8]/20 pt-2">
      <p className="font-display text-sm font-bold uppercase tracking-wide text-text-muted">
        Total <span className="text-base font-extrabold tabular-nums text-[#0a6aa8]">{formatPEN(order.totalCents)}</span>
      </p>
      {!cancelled &&
        (balance > 0 ? (
          <p className="rounded-md bg-amber-100 px-2 py-0.5 font-display text-sm font-extrabold uppercase tracking-wide text-amber-900 ring-1 ring-amber-500/50">
            Saldo <span className="tabular-nums">{formatPEN(balance)}</span>
          </p>
        ) : (
          <p className="inline-flex items-center gap-1 font-display text-sm font-extrabold uppercase tracking-wide text-green-700">
            <CheckCircle2 className="size-4" aria-hidden="true" /> Pagado
          </p>
        ))}
    </div>
  );
}

/** Tarjeta de pedido: franja y etiqueta de estado, cliente, líneas, entrega, dinero y avance rápido. */
export function OrderCard({ order, today, role, stallName, compact, onStatusChanged }: OrderCardProps) {
  const open = OPEN_STATUSES.includes(order.status);
  return (
    <Stitched className={cn('overflow-hidden', compact ? 'text-sm' : '')} data-testid="order-card" data-status={order.status}>
      <span aria-hidden="true" className={cn('absolute inset-y-0 left-0 z-10 w-1.5', ORDER_STATUS_STYLE[order.status].stripe)} />
      <div className="grid gap-2.5 py-3.5 pl-5 pr-3.5">
        <Link to={`/pedidos/${order.id}`} className="grid gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <div className={cn('flex flex-wrap justify-between gap-x-2 gap-y-1', compact ? 'flex-col items-start' : 'items-start')}>
            <p className="whitespace-nowrap font-display text-base font-extrabold uppercase leading-tight tracking-wide text-[#0a6aa8]">{order.code}</p>
            <StatusTag status={order.status} short />
          </div>
          <div className="min-w-0">
            <p className="line-clamp-2 break-words text-base font-semibold leading-snug">{order.customerName}</p>
            {order.itemsSummary && <p className="mt-0.5 line-clamp-2 break-words text-sm text-text-muted">{order.itemsSummary}</p>}
            {stallName && <p className="mt-0.5 text-xs text-text-muted">{stallName}</p>}
          </div>
          {open && <DueLine order={order} today={today} />}
          <Money order={order} />
        </Link>
        {open && role && onStatusChanged && <OrderQuickActions order={order} role={role} onChanged={onStatusChanged} />}
        <AuditStamp record={order} gender="m" />
      </div>
    </Stitched>
  );
}
