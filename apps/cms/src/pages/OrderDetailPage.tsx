import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, MessageCircle, Phone } from 'lucide-react';
import { formatPEN, isOrderClosed, todayLocal, type OrderDetail } from '@fa/shared';
import { AddPaymentForm } from '../components/orders/AddPaymentForm';
import { OrderLines } from '../components/orders/OrderLines';
import { OrderPayments } from '../components/orders/OrderPayments';
import { OrderStatusActions } from '../components/orders/OrderStatusActions';
import { QueryState } from '../components/ops/shared';
import { StatusTag } from '../components/ops/StatusTag';
import { SectionTitle, Stitched } from '../components/ops/Stitched';
import { useAsync } from '../hooks/useAsync';
import { usePaymentMethods } from '../lib/ops/hooks';
import { dueLabel, formatLocalDay } from '../lib/ops/orderView';
import { fetchOrder } from '../lib/opsApi';
import { formatLimaDateTime } from '../lib/receiptData';
import { AuditStamp } from '../components/common/AuditStamp';
import { useSessionStore } from '../store/sessionStore';

function Totals({ order }: { order: OrderDetail }) {
  const cells: Array<[string, number]> = [
    ['Total', order.totalCents],
    ['Abonado', order.paidCents],
    ['Saldo', Math.max(0, order.balanceCents)],
  ];
  return (
    // Celular: una fila por cifra (etiqueta a la izquierda, monto a la derecha); tres
    // columnas de `text-2xl` no entran en 360–430 px. Desde `sm`, las tres columnas.
    <dl className="grid gap-1 sm:grid-cols-3 sm:gap-2 sm:text-center">
      {cells.map(([label, cents]) => (
        <div key={label} className="flex items-baseline justify-between gap-3 sm:block">
          <dt className="font-display text-xs font-bold uppercase tracking-wide text-text-muted">{label}</dt>
          <dd className="font-display text-2xl font-extrabold tabular-nums text-[#0a6aa8]">{formatPEN(cents)}</dd>
        </div>
      ))}
    </dl>
  );
}

function Contact({ order }: { order: OrderDetail }) {
  const digits = order.customerPhone.replace(/\D/g, '');
  return (
    <div className="grid gap-1">
      <p className="text-lg font-semibold">{order.customerName}</p>
      {digits && (
        <div className="flex flex-wrap gap-2">
          <a href={`tel:${digits}`} className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-[#0a6aa8]">
            <Phone className="size-4" aria-hidden="true" /> {order.customerPhone}
          </a>
          <a
            href={`https://wa.me/${digits.length === 9 ? `51${digits}` : digits}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-[#0a6aa8]"
          >
            <MessageCircle className="size-4" aria-hidden="true" /> WhatsApp
          </a>
        </div>
      )}
    </div>
  );
}

/** /pedidos/:id: líneas, abonos, estado y entrega. El saldo siempre se calcula (total − abonos vigentes). */
export default function OrderDetailPage() {
  const { id } = useParams();
  // key: al pasar de /pedidos/1 a /pedidos/2 se monta de cero (sin pedido ni formulario de abono anteriores).
  return <OrderDetailView key={id} orderId={Number(id)} />;
}

function OrderDetailView({ orderId }: { orderId: number }) {
  const role = useSessionStore((state) => state.user?.role);
  const { methods } = usePaymentMethods();
  const result = useAsync(() => fetchOrder(orderId), [orderId]);
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const today = todayLocal();

  useEffect(() => {
    if (result.data) setOrder(result.data);
  }, [result.data]);

  const closed = order ? isOrderClosed(order.status) : false;

  return (
    <div className="mx-auto grid max-w-2xl gap-4">
      <Link to="/pedidos" className="inline-flex min-h-11 items-center gap-1.5 font-display text-sm font-extrabold uppercase text-[#0a6aa8]">
        <ArrowLeft className="size-4" aria-hidden="true" /> Pedidos
      </Link>
      <QueryState loading={result.loading && !order} error={result.error} onRetry={result.refetch} skeletonClass="h-72">
        {order && role && (
          <>
            <header className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="font-display text-3xl font-extrabold uppercase leading-none text-[#0a6aa8]">{order.code}</h1>
              <StatusTag status={order.status} />
            </header>
            <Stitched className="grid gap-3 p-4">
              <Contact order={order} />
              <p className="text-sm text-text-muted">
                <b>{closed ? (order.dueDate ? `Fecha de entrega ${formatLocalDay(order.dueDate)}` : 'Sin fecha de entrega') : dueLabel(order.dueDate, today)}</b>
              </p>
              {order.notes && <p className="rounded-lg border-2 border-dashed border-[#0a6aa8]/45 bg-white px-3 py-2 text-sm text-[#08507f]">{order.notes}</p>}
              {order.status === 'cancelled' && <p className="text-sm font-semibold text-[#08507f]">Cancelado: {order.cancelReason}</p>}
              {order.status === 'delivered' && order.deliveredAt && <p className="text-sm font-semibold text-[#08507f]">Entregado {formatLimaDateTime(order.deliveredAt)}</p>}
              <AuditStamp record={order} gender="m" className="border-t border-dashed border-[#0a6aa8]/20 pt-2" />
            </Stitched>
            <Stitched className="grid gap-3 p-4">
              <OrderLines items={order.items} />
              <Totals order={order} />
            </Stitched>
            <SectionTitle>Abonos</SectionTitle>
            <OrderPayments payments={order.payments} methods={methods} onVoided={setOrder} />
            {!closed && order.balanceCents > 0 && <AddPaymentForm order={order} methods={methods} onPaid={setOrder} />}
            {!closed && <OrderStatusActions order={order} role={role} onChanged={setOrder} />}
          </>
        )}
      </QueryState>
    </div>
  );
}
