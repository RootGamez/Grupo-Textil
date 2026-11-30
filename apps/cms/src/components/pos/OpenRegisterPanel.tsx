import { useState } from 'react';
import { Lock } from 'lucide-react';
import { useMutation } from '../../hooks/useMutation';
import { openCashSession } from '../../lib/opsApi';
import { toastSuccess } from '../../store/toastStore';
import { Button } from '../ui/Button';
import { Stitched } from '../ops/Stitched';
import { SolesField } from '../ops/SolesField';

interface OpenRegisterPanelProps {
  stallName: string;
  /** Solo admin/owner indican el puesto; el vendedor abre el suyo. */
  locationId?: number;
  onOpened: () => void;
}

/** "Abre la caja": sin caja abierta no se puede vender ni cobrar abonos en efectivo. */
export function OpenRegisterPanel({ stallName, locationId, onOpened }: OpenRegisterPanelProps) {
  const [opening, setOpening] = useState<number | null>(null);
  const open = useMutation(openCashSession);

  async function submit() {
    const session = await open.mutate({ locationId, openingCashCents: opening ?? 0, notes: '' });
    if (session) {
      toastSuccess('Caja abierta');
      onOpened();
    }
  }

  return (
    <Stitched className="mx-auto grid max-w-md gap-4 p-6">
      <div className="flex items-center gap-3">
        <Lock className="size-8 text-[#0a6aa8]" aria-hidden="true" />
        <div>
          <h2 className="font-display text-2xl font-extrabold uppercase leading-none text-[#0a6aa8]">Abre la caja</h2>
          <p className="text-sm text-text-muted">{stallName}: sin caja abierta no se puede vender.</p>
        </div>
      </div>
      <SolesField label="Efectivo con el que abres" valueCents={opening} onChange={setOpening} size="lg" hint="Si no hay sencillo, deja 0." />
      <Button variant="success" size="lg" loading={open.loading} onClick={submit} className="w-full">
        Abrir caja
      </Button>
    </Stitched>
  );
}
