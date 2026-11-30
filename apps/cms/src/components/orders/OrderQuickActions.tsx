import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MoreHorizontal } from 'lucide-react';
import { formatPEN, type OrderStatus, type OrderSummaryRow, type Role } from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { splitActions, statusActions, type StatusAction } from '../../lib/ops/orderView';
import { orderStatusLabel } from '../../lib/orderStatus';
import { changeOrderStatus } from '../../lib/opsApi';
import { toastSuccess } from '../../store/toastStore';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../ui/DropdownMenu';
import { TextField } from '../ui/FormField';

interface OrderQuickActionsProps {
  order: OrderSummaryRow;
  role: Role;
  onChanged: (id: number, status: OrderStatus) => void;
}

/** Textos cortos del botón principal: la tarjeta es angosta en columnas de escritorio. */
const CARD_LABEL: Partial<Record<OrderStatus, string>> = { in_production: 'A producción', ready: 'Marcar listo', delivered: 'Entregar' };

/**
 * Cambio de estado desde la tarjeta: botón principal (siguiente paso) + menú
 * «Más» con el resto de transiciones válidas. Cancelar pide motivo; entregar
 * con saldo (solo admin) pide confirmar. El vendedor con saldo ve «Cobrar saldo».
 */
export function OrderQuickActions({ order, role, onChanged }: OrderQuickActionsProps) {
  const [pending, setPending] = useState<StatusAction | null>(null);
  const [reason, setReason] = useState('');
  const change = useMutation(changeOrderStatus);
  const { primary, rest } = splitActions(statusActions(order.status, order.balanceCents, role), order.status);
  if (!primary && rest.length === 0) return null;

  async function apply(action: StatusAction) {
    const updated = await change.mutate(order.id, {
      status: action.to,
      ...(action.needsReason ? { reason: reason.trim() } : {}),
    });
    if (!updated) return;
    toastSuccess(action.needsReason ? `${order.code} cancelado` : `${order.code} · ${orderStatusLabel(action.to)}`);
    setPending(null);
    setReason('');
    onChanged(order.id, action.to);
  }

  function run(action: StatusAction) {
    if (action.needsReason || action.warnBalance) {
      setReason('');
      setPending(action);
    } else void apply(action);
  }

  const blocked = primary?.blockedReason ?? null;
  const cancelling = pending?.needsReason ?? false;

  return (
    <div className="flex items-stretch gap-2">
      {primary &&
        (blocked ? (
          <Button asChild size="sm" variant="success-outline" className="min-w-0 flex-1">
            <Link to={`/pedidos/${order.id}`} title={blocked}>
              Cobrar saldo
            </Link>
          </Button>
        ) : (
          <Button size="sm" variant="success" className="min-w-0 flex-1" loading={change.loading} onClick={() => run(primary)}>
            {CARD_LABEL[primary.to] ?? primary.label}
          </Button>
        ))}
      {rest.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon" variant="outline" aria-label={`Más acciones de ${order.code}`} disabled={change.loading}>
              <MoreHorizontal aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            {rest.map((action) => (
              <DropdownMenuItem
                key={action.to}
                destructive={action.to === 'cancelled'}
                disabled={action.blockedReason !== null}
                onSelect={() => run(action)}
              >
                {action.label}
                {action.blockedReason && <span className="ml-auto text-xs text-text-muted">saldo</span>}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <Dialog open={pending !== null} onOpenChange={(open) => !open && !change.loading && setPending(null)}>
        <DialogContent>
          {pending && (
            <>
              <DialogTitle>{pending.label}</DialogTitle>
              <DialogDescription>
                {pending.warnBalance
                  ? `${order.code} aún tiene un saldo de ${formatPEN(order.balanceCents)} por cobrar. Como administrador puedes entregarlo igual.`
                  : `${order.code} · ${order.customerName}. Los abonos se anulan desde el detalle del pedido.`}
              </DialogDescription>
              {cancelling && (
                <TextField label="Motivo de la cancelación" value={reason} maxLength={200} onChange={(event) => setReason(event.target.value)} />
              )}
              <Button
                size="lg"
                variant={cancelling ? 'danger' : pending.warnBalance ? 'warning' : 'success'}
                loading={change.loading}
                disabled={cancelling && reason.trim().length < 3}
                onClick={() => void apply(pending)}
                className="w-full"
              >
                {pending.warnBalance ? 'Entregar con saldo' : pending.label}
              </Button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
