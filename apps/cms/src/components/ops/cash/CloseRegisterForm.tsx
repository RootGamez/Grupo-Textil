import { useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { formatPEN } from '@fa/shared';
import { useMutation } from '../../../hooks/useMutation';
import { cashDifference, differenceInfo } from '../../../lib/ops/cash';
import type { CashSessionView } from '../../../lib/ops/types';
import { closeCashSession } from '../../../lib/opsApi';
import { toastSuccess } from '../../../store/toastStore';
import { Button } from '../../ui/Button';
import { SwitchField } from '../../ui/Switch';
import { TextField } from '../../ui/FormField';
import { Stitched } from '../Stitched';
import { SolesField } from '../SolesField';

interface CloseRegisterFormProps {
  sessionId: number;
  expectedCashCents: number | null;
  onClosed: (session: CashSessionView) => void;
}

/** Cierre: cuadrar (contar el efectivo) o cerrar sin cuadrar. La diferencia se ve antes de confirmar. */
export function CloseRegisterForm({ sessionId, expectedCashCents, onClosed }: CloseRegisterFormProps) {
  const [reconcile, setReconcile] = useState(true);
  const [counted, setCounted] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const close = useMutation(closeCashSession);
  const diff = reconcile ? cashDifference(expectedCashCents, counted) : null;
  const info = diff === null ? null : differenceInfo(diff);

  async function submit() {
    const body = reconcile
      ? { reconcile: true, countedCashCents: counted ?? 0, notes }
      : { reconcile: false, notes };
    const closed = await close.mutate(sessionId, body);
    if (closed) {
      toastSuccess('Caja cerrada');
      onClosed(closed);
    }
  }

  return (
    <Stitched className="grid gap-4 p-4">
      <h2 className="flex items-center gap-2 font-display text-xl font-extrabold uppercase text-[#0a6aa8]">
        <LockKeyhole className="size-5" aria-hidden="true" /> Cerrar caja
      </h2>
      <SwitchField label="Cuadrar caja" description="Cuenta el efectivo y compáralo con lo esperado." checked={reconcile} onCheckedChange={setReconcile} variant="card" />
      {reconcile && (
        <>
          <SolesField label="Efectivo contado" valueCents={counted} onChange={setCounted} size="lg" hint={expectedCashCents === null ? undefined : `Esperado: ${formatPEN(expectedCashCents)}`} />
          {info && (
            <p role="status" className="rounded-lg border-2 border-dashed border-[#0a6aa8]/45 bg-white px-4 py-3 text-center font-display text-xl font-extrabold uppercase text-[#08507f]">
              {info.tone === 'ok' ? '✔ ' : info.tone === 'short' ? '▼ ' : '▲ '}
              {info.text}
            </p>
          )}
        </>
      )}
      <TextField label="Notas (opcional)" value={notes} maxLength={500} onChange={(event) => setNotes(event.target.value)} />
      <Button variant="success" size="lg" loading={close.loading} disabled={reconcile && counted === null} onClick={submit} className="min-h-14 w-full">
        Cerrar caja
      </Button>
    </Stitched>
  );
}
