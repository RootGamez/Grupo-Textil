import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { formatPEN, type PaymentMethod } from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { usePosCartStore } from '../../lib/ops/cartStore';
import { createOrder } from '../../lib/opsApi';
import { buildOrderInput, type CustomerRef } from '../../lib/posCartInput';
import type { CartLine } from '../../lib/posCart';
import { toastSuccess } from '../../store/toastStore';
import { Button } from '../ui/Button';
import { DatePicker } from '../ui/DatePicker';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import { TextAreaField, TextField } from '../ui/FormField';
import { Chip } from '../ops/shared';
import { SolesField } from '../ops/SolesField';
import { CustomerPicker } from './CustomerPicker';

interface OrderFromCartDialogProps {
  open: boolean;
  totalCents: number;
  lines: readonly CartLine[];
  methods: PaymentMethod[];
  locationId?: number;
  onClose: () => void;
}

function Body({ totalCents, lines, methods, locationId, onClose }: Omit<OrderFromCartDialogProps, 'open'>) {
  const navigate = useNavigate();
  const { customer: cartCustomer, orderUuid, paymentUuid, clear } = usePosCartStore();
  const [customer, setCustomer] = useState<CustomerRef | null>(cartCustomer);
  const [phone, setPhone] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [advance, setAdvance] = useState<number | null>(null);
  const [methodKey, setMethodKey] = useState(methods[0]?.key ?? 'efectivo');
  const order = useMutation(createOrder);
  const overpay = advance !== null && advance > totalCents;
  const ready = customer !== null && customer.name.trim() !== '' && !overpay;

  async function submit() {
    if (!customer) return;
    const body = buildOrderInput({
      clientUuid: orderUuid,
      locationId,
      lines,
      customer: { ...customer, phone: customer.phone || phone.trim() },
      dueDate: dueDate || null,
      notes,
      initialPayment: advance ? { clientUuid: paymentUuid, amountCents: advance, paymentMethod: methodKey } : null,
    });
    const created = await order.mutate(body);
    if (!created) return;
    toastSuccess(`Pedido ${created.code} creado`);
    clear();
    onClose();
    navigate(`/pedidos/${created.id}`);
  }

  return (
    <>
      <DialogTitle>Convertir en pedido</DialogTitle>
      <DialogDescription>Total {formatPEN(totalCents)}. El stock se descuenta al entregar.</DialogDescription>
      <CustomerPicker customer={customer} onChange={setCustomer} required />
      {customer && !customer.phone && <TextField label="Celular (para avisarle)" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} />}
      <DatePicker label="Fecha de entrega" value={dueDate} onValueChange={setDueDate} clearable placeholder="Sin fecha" />
      <SolesField label="Abono inicial (opcional)" valueCents={advance} onChange={setAdvance} error={overpay ? 'El abono supera el total' : undefined} />
      {advance ? (
        <section aria-label="Método del abono" className="flex flex-wrap gap-2">
          {methods.map((method) => (
            <Chip key={method.key} selected={method.key === methodKey} onClick={() => setMethodKey(method.key)} className="flex-1">
              {method.label}
            </Chip>
          ))}
        </section>
      ) : null}
      <TextAreaField label="Notas" rows={2} value={notes} maxLength={500} onChange={(event) => setNotes(event.target.value)} />
      <Button size="lg" loading={order.loading} disabled={!ready} onClick={submit} className="w-full">
        Crear pedido
      </Button>
    </>
  );
}

/** Mismo ticket → POST /orders con abono inicial opcional. */
export function OrderFromCartDialog({ open, ...rest }: OrderFromCartDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && rest.onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">{open && <Body {...rest} />}</DialogContent>
    </Dialog>
  );
}
