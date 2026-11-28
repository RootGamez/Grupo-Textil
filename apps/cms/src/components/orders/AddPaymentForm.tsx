import { useState } from 'react';
import { formatPEN, paymentAmountError, type OrderDetail, type PaymentMethod } from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { addOrderPayment } from '../../lib/opsApi';
import { toastSuccess } from '../../store/toastStore';
import { Button } from '../ui/Button';
import { Chip } from '../ops/shared';
import { SolesField } from '../ops/SolesField';
import { Stitched } from '../ops/Stitched';

interface AddPaymentFormProps {
  order: OrderDetail;
  methods: PaymentMethod[];
  onPaid: (order: OrderDetail) => void;
}

/** Registrar un abono. El `clientUuid` se mantiene en reintentos del mismo abono y se renueva tras un éxito o si cambia el monto/método. */
export function AddPaymentForm({ order, methods, onPaid }: AddPaymentFormProps) {
  const [amount, setAmountState] = useState<number | null>(null);
  const [methodKey, setMethodKeyState] = useState(methods.find((m) => m.key === 'efectivo')?.key ?? methods[0]?.key ?? 'efectivo');
  const [uuid, setUuid] = useState(() => crypto.randomUUID());
  // Otro cuerpo = otro abono: nunca reutilizar el uuid de un intento con monto o método distinto.
  const setAmount = (next: number | null) => {
    if (next !== amount) setUuid(crypto.randomUUID());
    setAmountState(next);
  };
  const setMethodKey = (next: string) => {
    if (next !== methodKey) setUuid(crypto.randomUUID());
    setMethodKeyState(next);
  };
  const pay = useMutation(addOrderPayment);
  const error = amount === null ? null : paymentAmountError(order.totalCents, order.paidCents, amount);

  async function submit() {
    if (amount === null || error) return;
    const updated = await pay.mutate(order.id, { clientUuid: uuid, amountCents: amount, paymentMethod: methodKey, note: '' });
    if (!updated) return;
    toastSuccess('Abono registrado');
    setAmount(null);
    setUuid(crypto.randomUUID());
    onPaid(updated);
  }

  return (
    <Stitched className="grid gap-3 p-4">
      <h3 className="font-display text-lg font-extrabold uppercase text-[#0a6aa8]">Agregar abono</h3>
      <div className="flex flex-wrap gap-2">
        <Chip selected={amount === order.balanceCents} onClick={() => setAmount(order.balanceCents)}>
          Saldo {formatPEN(order.balanceCents)}
        </Chip>
        {order.balanceCents >= 200 && (
          <Chip selected={amount === Math.round(order.balanceCents / 2)} onClick={() => setAmount(Math.round(order.balanceCents / 2))}>
            Mitad
          </Chip>
        )}
      </div>
      <SolesField label="Monto del abono" valueCents={amount} onChange={setAmount} size="lg" error={error ?? undefined} />
      <section aria-label="Método de pago" className="flex flex-wrap gap-2">
        {methods.map((method) => (
          <Chip key={method.key} selected={method.key === methodKey} onClick={() => setMethodKey(method.key)} className="flex-1">
            {method.label}
          </Chip>
        ))}
      </section>
      <Button size="lg" loading={pay.loading} disabled={amount === null || error !== null} onClick={submit} className="w-full">
        Registrar abono
      </Button>
    </Stitched>
  );
}
