import { useState } from 'react';
import { formatPEN, type OrderDetail, type Role } from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { statusActions, type StatusAction } from '../../lib/ops/orderView';
import { changeOrderStatus } from '../../lib/opsApi';
import { toastSuccess } from '../../store/toastStore';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import { TextField } from '../ui/FormField';

interface OrderStatusActionsProps {
  order: OrderDetail;
  role: Role;
  onChanged: (order: OrderDetail) => void;
}

interface PendingAction {
  action: StatusAction;
}

function ConfirmBody({ order, action, onChanged, onClose }: { order: OrderDetail; action: StatusAction; onChanged: (o: OrderDetail) => void; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const change = useMutation(changeOrderStatus);
  const cancelling = action.to === 'cancelled';
  const activePayments = order.payments.filter((payment) => payment.voidedAt === null);

  async function submit() {
    const updated = await change.mutate(order.id, { status: action.to, ...(cancelling ? { reason: reason.trim() } : {}) });
    if (updated) {
      toastSuccess(cancelling ? 'Pedido cancelado' : 'Estado actualizado');
      onChanged(updated);
      onClose();
    }
  }

  return (
    <>
      <DialogTitle>{action.label}</DialogTitle>
      <DialogDescription>
        {action.warnBalance
          ? `Este pedido aún tiene un saldo de ${formatPEN(order.balanceCents)} por cobrar. Como administrador puedes entregarlo igual.`
          : cancelling
            ? 'Los abonos que devuelvas al cliente se anulan uno por uno desde el detalle del pedido.'
            : `${order.code} · ${order.customerName}`}
      </DialogDescription>
      {cancelling && activePayments.length > 0 && (
        <p className="rounded-lg border-2 border-dashed border-[#0a6aa8]/45 bg-white px-3 py-2 text-sm font-semibold text-[#08507f]">
          Hay {activePayments.length} abono(s) por {formatPEN(order.paidCents)}. Anúlalos si los devuelves.
        </p>
      )}
      {cancelling && <TextField label="Motivo de la cancelación" value={reason} maxLength={200} onChange={(event) => setReason(event.target.value)} />}
      <Button
        size="lg"
        variant={cancelling ? 'danger' : 'success'}
        loading={change.loading}
        disabled={cancelling && reason.trim().length < 3}
        onClick={submit}
        className="w-full"
      >
        {action.warnBalance ? 'Entregar con saldo' : action.label}
      </Button>
    </>
  );
}

/** Jerarquía: avanzar = verde, volver atrás = ámbar, cancelar = rojo (docs/jerarquia-de-botones.md). */
function actionVariant(action: StatusAction, isFirstForward: boolean): 'danger-outline' | 'success' | 'success-outline' | 'warning-outline' {
  if (action.to === 'cancelled') return 'danger-outline';
  if (action.to === 'pending') return 'warning-outline';
  return isFirstForward ? 'success' : 'success-outline';
}

/** Transiciones válidas del pedido. El vendedor no entrega con saldo (bloqueado y explicado). */
export function OrderStatusActions({ order, role, onChanged }: OrderStatusActionsProps) {
  const [pending, setPending] = useState<PendingAction | null>(null);
  const change = useMutation(changeOrderStatus);
  const actions = statusActions(order.status, order.balanceCents, role);
  if (actions.length === 0) return null;
  const firstForward = actions.find((a) => a.to !== 'cancelled' && a.to !== 'pending');

  async function run(action: StatusAction) {
    if (action.needsReason || action.warnBalance) {
      setPending({ action });
      return;
    }
    const updated = await change.mutate(order.id, { status: action.to });
    if (updated) {
      toastSuccess('Estado actualizado');
      onChanged(updated);
    }
  }

  return (
    <section aria-label="Cambiar estado" className="grid gap-2">
      {actions.map((action) => (
        <div key={action.to} className="grid gap-1">
          <Button
            size="lg"
            variant={actionVariant(action, action === firstForward)}
            disabled={action.blockedReason !== null}
            loading={change.loading}
            onClick={() => run(action)}
          >
            {action.label}
          </Button>
          {action.blockedReason && <p className="text-center text-sm font-semibold text-[#08507f]">{action.blockedReason}</p>}
        </div>
      ))}
      <Dialog open={pending !== null} onOpenChange={(open) => !open && setPending(null)}>
        <DialogContent>
          {pending && <ConfirmBody order={order} action={pending.action} onChanged={onChanged} onClose={() => setPending(null)} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}
