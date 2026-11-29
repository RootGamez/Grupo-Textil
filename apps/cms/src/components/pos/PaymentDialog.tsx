import { useState } from 'react';
import type { PaymentMethod, SaleDetail } from '@fa/shared';
import { formatPEN } from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { usePosCartStore } from '../../lib/ops/cartStore';
import { cashQuickAmounts, changeFor } from '../../lib/ops/money';
import { createSale } from '../../lib/opsApi';
import { buildSaleInput } from '../../lib/posCartInput';
import type { CartLine } from '../../lib/posCart';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import { Chip } from '../ops/shared';
import { SolesField } from '../ops/SolesField';

interface PaymentDialogProps {
  open: boolean;
  totalCents: number;
  lines: readonly CartLine[];
  methods: PaymentMethod[];
  /** Solo admin/owner (el vendedor opera en su puesto). */
  locationId?: number;
  onClose: () => void;
  onSold: (sale: SaleDetail, customerPhone: string) => void;
}

function Body({ totalCents, lines, methods, locationId, onClose, onSold }: Omit<PaymentDialogProps, 'open'>) {
  const customer = usePosCartStore((s) => s.customer);
  const saleUuid = usePosCartStore((s) => s.saleUuid);
  const clear = usePosCartStore((s) => s.clear);
  const [methodKey, setMethodKey] = useState(methods.find((m) => m.key === 'efectivo')?.key ?? methods[0]?.key ?? 'efectivo');
  const [received, setReceived] = useState<number | null>(null);
  const sale = useMutation(createSale);
  const isCash = methods.find((m) => m.key === methodKey)?.isCash ?? methodKey === 'efectivo';
  const change = changeFor(totalCents, received);
  const cashShort = isCash && received !== null && received < totalCents;

  async function confirm() {
    const body = buildSaleInput({
      clientUuid: saleUuid,
      locationId,
      lines,
      paymentMethod: methodKey,
      cashReceivedCents: isCash ? received : null,
      customer,
    });
    const created = await sale.mutate(body);
    if (!created) return;
    const phone = customer?.phone ?? '';
    clear();
    onClose();
    onSold(created, phone);
  }

  return (
    <>
      <DialogTitle>Cobrar</DialogTitle>
      <DialogDescription className="sr-only">Elige cómo paga el cliente.</DialogDescription>
      <p className="text-center font-display text-5xl font-extrabold tabular-nums text-[#0a6aa8]">{formatPEN(totalCents)}</p>
      <section aria-label="Método de pago" className="flex flex-wrap gap-2">
        {methods.map((method) => (
          <Chip key={method.key} selected={method.key === methodKey} onClick={() => setMethodKey(method.key)} className="flex-1">
            {method.label}
          </Chip>
        ))}
      </section>
      {isCash && (
        <div className="grid gap-3">
          <div className="flex flex-wrap gap-2">
            {cashQuickAmounts(totalCents).map((amount) => (
              <Chip key={amount} selected={received === amount} onClick={() => setReceived(amount)}>
                {amount === totalCents ? 'Exacto' : formatPEN(amount)}
              </Chip>
            ))}
          </div>
          <SolesField label="Me dieron" valueCents={received} onChange={setReceived} size="lg" error={cashShort ? 'No alcanza para el total' : undefined} />
          {change !== null && (
            <p className="rounded-lg border-2 border-dashed border-[#0a6aa8]/45 bg-white px-4 py-3 text-center font-display text-2xl font-extrabold uppercase text-[#1279bb]">
              Vuelto {formatPEN(change)}
            </p>
          )}
        </div>
      )}
      <Button size="lg" loading={sale.loading} disabled={cashShort} onClick={confirm} className="min-h-16 w-full text-xl">
        Confirmar cobro
      </Button>
    </>
  );
}

/** Cobro: método, efectivo recibido y vuelto. El `clientUuid` viaja estable entre reintentos. */
export function PaymentDialog({ open, ...rest }: PaymentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && rest.onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">{open && <Body {...rest} />}</DialogContent>
    </Dialog>
  );
}
