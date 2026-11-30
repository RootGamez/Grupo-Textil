import { useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { serviceOptionUpdateSchema, type ServiceOption, type ServiceOptionUpdateInput } from '@fa/shared';
import { useAction, useMutation } from '../../hooks/useMutation';
import { servicesApi } from '../../lib/catalogApi';
import { parseWith } from '../../lib/zodForm';
import { toastSuccess } from '../../store/toastStore';
import { Badge } from '../ui/badge';
import { Button } from '../ui/Button';
import { useConfirm } from '../ui/ConfirmDialog';
import { TextField } from '../ui/FormField';
import { MoneyField } from '../ui/MoneyField';
import { Switch } from '../ui/Switch';

interface OptionRowProps {
  option: ServiceOption;
  onChanged: () => void;
}

/** Una opción del servicio ("Bordado", "Espalda") con su recargo por unidad. */
export function OptionRow({ option, onChanged }: OptionRowProps) {
  const [label, setLabel] = useState(option.label);
  const [surchargeCents, setSurchargeCents] = useState<number | null>(option.surchargeCents);
  const [isActive, setIsActive] = useState(option.isActive);
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();
  const { mutate: save, loading } = useMutation((body: ServiceOptionUpdateInput) =>
    servicesApi.updateOption(option.id, body),
  );
  const { run: remove } = useAction(() => servicesApi.removeOption(option.id));
  const dirty = label !== option.label || (surchargeCents ?? 0) !== option.surchargeCents || isActive !== option.isActive;

  async function handleSave() {
    const parsed = parseWith(serviceOptionUpdateSchema, { label, surchargeCents: surchargeCents ?? 0, isActive });
    if (!parsed.ok) {
      setError(Object.values(parsed.errors)[0] ?? 'Revisa los datos');
      return;
    }
    setError(null);
    if ((await save(parsed.data)) !== undefined) {
      toastSuccess('Opción guardada');
      onChanged();
    }
  }

  async function handleRemove() {
    if (!(await confirm({ title: `¿Quitar la opción "${option.label}"?`, description: 'Las ventas y pedidos anteriores conservan su detalle.', confirmLabel: 'Quitar' }))) return;
    if ((await remove()).ok) {
      toastSuccess('Opción quitada');
      onChanged();
    }
  }

  return (
    <li className="grid grid-cols-2 items-end gap-2 rounded-md border border-border bg-white p-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto_auto]">
      <TextField label="Opción" value={label} onChange={(e) => setLabel(e.target.value)} className="col-span-2 sm:col-span-1" />
      <MoneyField label="Recargo por unidad" valueCents={surchargeCents} onChangeCents={setSurchargeCents} />
      <label className="flex min-h-12 items-center gap-2 text-sm text-text-muted">
        <Switch checked={isActive} onCheckedChange={setIsActive} aria-label={`Opción ${option.label} activa`} />
        {isActive ? 'Activa' : <Badge variant="muted">Inactiva</Badge>}
      </label>
      <div className="col-span-2 flex gap-2 sm:col-span-1">
        <Button variant="success" size="sm" disabled={!dirty} loading={loading} onClick={() => void handleSave()} aria-label={`Guardar opción ${option.label}`}>
          <Check aria-hidden="true" />
          Guardar
        </Button>
        <Button variant="danger-outline" size="icon" onClick={() => void handleRemove()} aria-label={`Quitar opción ${option.label}`}>
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
      {error && (
        <p role="alert" className="col-span-2 text-sm font-medium text-destructive sm:col-span-4">
          {error}
        </p>
      )}
    </li>
  );
}
