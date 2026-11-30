import { useState } from 'react';
import { Ban } from 'lucide-react';
import { formatPEN, type OrderDetail, type OrderPayment, type PaymentMethod } from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { voidOrderPayment } from '../../lib/opsApi';
import { formatLimaDateTime, paymentLabel } from '../../lib/receiptData';
import { toastSuccess } from '../../store/toastStore';
import { cn } from '../../lib/utils';
import { Button } from '../ui/Button';
import { AuditStamp } from '../common/AuditStamp';
import { TextField } from '../ui/FormField';

interface OrderPaymentsProps {
  payments: OrderPayment[];
  methods: PaymentMethod[];
  onVoided: (order: OrderDetail) => void;
}

function VoidRow({ payment, onVoided }: { payment: OrderPayment; onVoided: (o: OrderDetail) => void }) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const voiding = useMutation(voidOrderPayment);

  async function submit() {
    const updated = await voiding.mutate(payment.id, reason.trim());
    if (updated) {
      toastSuccess('Abono anulado');
      onVoided(updated);
    }
  }

  if (!asking) {
    return (
      <Button variant="danger-outline" size="sm" onClick={() => setAsking(true)}>
        <Ban aria-hidden="true" /> Anular
      </Button>
    );
  }
  return (
    <div className="grid w-full gap-2">
      <TextField label="Motivo" value={reason} maxLength={200} onChange={(event) => setReason(event.target.value)} />
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={() => setAsking(false)}>
          Cancelar
        </Button>
        <Button variant="danger" size="sm" loading={voiding.loading} disabled={reason.trim().length < 3} onClick={submit}>
          Anular abono
        </Button>
      </div>
    </div>
  );
}

/** Historial de abonos. Los anulados quedan tachados con su motivo (nunca se borran). */
export function OrderPayments({ payments, methods, onVoided }: OrderPaymentsProps) {
  if (payments.length === 0) return <p className="text-sm text-text-muted">Todavía no hay abonos.</p>;
  return (
    <ul className="grid gap-2">
      {payments.map((payment) => {
        const voided = payment.voidedAt !== null;
        return (
          <li key={payment.id} className="grid gap-1 rounded-lg border-2 border-[#0a6aa8]/20 bg-card px-3 py-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className={cn('font-display text-xl font-extrabold tabular-nums text-[#0a6aa8]', voided && 'line-through opacity-60')}>
                {formatPEN(payment.amountCents)}
              </span>
              <span className="text-sm text-text-muted">
                {paymentLabel(payment.paymentMethod, methods)} · {formatLimaDateTime(payment.createdAt)}
              </span>
            </div>
            <AuditStamp record={payment} gender="m" />
            {voided ? (
              <p className="text-sm font-semibold text-[#08507f]">Anulado: {payment.voidReason}</p>
            ) : (
              <div className="flex justify-end">
                <VoidRow payment={payment} onVoided={onVoided} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
