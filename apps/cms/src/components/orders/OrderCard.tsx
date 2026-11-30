import { Link } from 'react-router-dom';
import { AlarmClock, CalendarClock } from 'lucide-react';
import { formatPEN, type OrderSummaryRow } from '@fa/shared';
import { dueLabel, dueState } from '../../lib/ops/orderView';
import { cn } from '../../lib/utils';
import { StatusTag } from '../ops/StatusTag';
import { Stitched } from '../ops/Stitched';

interface OrderCardProps {
  order: OrderSummaryRow;
  today: string;
  stallName?: string;
}

/** Tarjeta de pedido: cliente, estado, fecha de entrega y total / abonado / saldo. */
export function OrderCard({ order, today, stallName }: OrderCardProps) {
  const open = order.status === 'pending' || order.status === 'in_production' || order.status === 'ready';
  const due = open ? dueState(order.dueDate, today) : 'none';
  const urgent = due === 'overdue' || due === 'today';
  const Icon = urgent ? AlarmClock : CalendarClock;
  return (
    <Link to={`/pedidos/${order.id}`} className="block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring">
      <Stitched className="grid gap-2 p-4 transition-colors hover:bg-[#cfeafb]/40">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-display text-lg font-extrabold uppercase leading-tight text-[#0a6aa8]">{order.code}</p>
            <p className="truncate font-semibold">{order.customerName}</p>
            {stallName && <p className="text-xs text-text-muted">{stallName}</p>}
          </div>
          <StatusTag status={order.status} />
        </div>
        {open && (
          <p className={cn('flex items-center gap-1.5 text-sm', urgent ? 'font-bold text-[#08507f]' : 'text-text-muted')}>
            <Icon className="size-4" aria-hidden="true" />
            {urgent && due === 'overdue' ? 'Atrasado · ' : ''}
            {dueLabel(order.dueDate, today)}
          </p>
        )}
        <dl className="grid grid-cols-3 gap-2 border-t-2 border-dashed border-[#0a6aa8]/20 pt-2 text-center">
          {[
            ['Total', order.totalCents],
            ['Abonado', order.paidCents],
            ['Saldo', Math.max(0, order.balanceCents)],
          ].map(([label, cents]) => (
            <div key={label as string} className="@container min-w-0">
              <dt className="font-display text-xs font-bold uppercase tracking-wide text-text-muted">{label}</dt>
              <dd className={cn('font-display text-base font-extrabold tabular-nums @[6rem]:text-lg', label === 'Saldo' && (cents as number) > 0 ? 'text-[#08507f] underline decoration-2 underline-offset-4' : 'text-[#0a6aa8]')}>
                {formatPEN(cents as number)}
              </dd>
            </div>
          ))}
        </dl>
      </Stitched>
    </Link>
  );
}
