import { useState } from 'react';
import { Ban } from 'lucide-react';
import type { SaleDetail } from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { voidSale } from '../../lib/opsApi';
import { toastSuccess } from '../../store/toastStore';
import { Button } from '../ui/Button';
import { TextField } from '../ui/FormField';
import { ReceiptDialog } from '../receipt/ReceiptDialog';

interface SaleDetailDialogProps {
  sale: SaleDetail | null;
  /** Si el usuario puede anular esta venta (vendedor: solo de su caja abierta; la API lo valida). */
  canVoid: boolean;
  customerPhone?: string;
  onClose: () => void;
  /** Se llama con la venta ya anulada. */
  onVoided: (sale: SaleDetail) => void;
}

function VoidForm({ sale, onVoided }: { sale: SaleDetail; onVoided: (s: SaleDetail) => void }) {
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const voiding = useMutation(voidSale);

  async function submit() {
    const result = await voiding.mutate(sale.id, reason.trim());
    if (result) {
      toastSuccess('Venta anulada');
      onVoided(result);
    }
  }

  if (!asking) {
    return (
      <Button variant="ghost" onClick={() => setAsking(true)} className="w-full text-[#c13526]">
        <Ban aria-hidden="true" /> Anular venta
      </Button>
    );
  }
  return (
    <div className="grid gap-2 rounded-lg border-2 border-[#c13526]/40 p-3">
      <TextField label="Motivo de la anulación" value={reason} maxLength={200} onChange={(event) => setReason(event.target.value)} />
      <Button variant="danger" loading={voiding.loading} disabled={reason.trim().length < 3} onClick={submit}>
        Confirmar anulación
      </Button>
    </div>
  );
}

/** Nota de venta con opción de anular (motivo obligatorio). */
export function SaleDetailDialog({ sale, canVoid, customerPhone, onClose, onVoided }: SaleDetailDialogProps) {
  const voidable = sale !== null && canVoid && sale.voidedAt === null;
  return (
    <ReceiptDialog
      sale={sale}
      onClose={onClose}
      customerPhone={customerPhone}
      title={sale?.receiptNumber ?? 'Nota de venta'}
      footer={voidable && sale ? <VoidForm sale={sale} onVoided={onVoided} /> : null}
    />
  );
}
