import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  OPTION_SELECTIONS,
  optionGroupUpdateSchema,
  serviceOptionSchema,
  type OptionSelection,
  type ServiceOptionInput,
  type ServiceOptionGroup,
} from '@fa/shared';
import { useAction, useMutation } from '../../hooks/useMutation';
import { servicesApi } from '../../lib/catalogApi';
import { parseWith } from '../../lib/zodForm';
import { toastSuccess } from '../../store/toastStore';
import { Button } from '../ui/Button';
import { Card } from '../ui/card';
import { useConfirm } from '../ui/ConfirmDialog';
import { TextField } from '../ui/FormField';
import { MoneyField } from '../ui/MoneyField';
import { Select } from '../ui/Select';
import { SwitchField } from '../ui/Switch';
import { OptionRow } from './OptionRow';

const SELECTION_OPTIONS = OPTION_SELECTIONS.map((value) => ({
  value,
  label: value === 'single' ? 'Elige una' : 'Elige varias',
}));

function AddOption({ groupId, onAdded }: { groupId: number; onAdded: () => void }) {
  const [label, setLabel] = useState('');
  const [surchargeCents, setSurchargeCents] = useState<number | null>(0);
  const [error, setError] = useState<string | null>(null);
  const { mutate, loading } = useMutation((body: ServiceOptionInput) => servicesApi.addOption(groupId, body));

  async function handleAdd() {
    const parsed = parseWith(serviceOptionSchema, { label, surchargeCents: surchargeCents ?? 0 });
    if (!parsed.ok) {
      setError(Object.values(parsed.errors)[0] ?? 'Revisa los datos');
      return;
    }
    setError(null);
    if ((await mutate(parsed.data)) !== undefined) {
      toastSuccess('Opción agregada');
      setLabel('');
      setSurchargeCents(0);
      onAdded();
    }
  }

  return (
    <div className="grid grid-cols-2 items-end gap-2 border-t border-dashed border-input pt-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto]">
      <TextField label="Nueva opción" placeholder="Ej. Bordado" value={label} onChange={(e) => setLabel(e.target.value)} className="col-span-2 sm:col-span-1" />
      <MoneyField label="Recargo por unidad" valueCents={surchargeCents} onChangeCents={setSurchargeCents} />
      <Button variant="success-outline" size="sm" loading={loading} onClick={() => void handleAdd()}>
        <Plus aria-hidden="true" />
        Agregar
      </Button>
      {error && (
        <p role="alert" className="col-span-2 text-sm font-medium text-destructive sm:col-span-3">
          {error}
        </p>
      )}
    </div>
  );
}

interface OptionGroupCardProps {
  group: ServiceOptionGroup;
  onChanged: () => void;
}

/** Un grupo de opciones ("Técnica", "Ubicación") con sus datos y sus opciones. */
export function OptionGroupCard({ group, onChanged }: OptionGroupCardProps) {
  const [name, setName] = useState(group.name);
  const [selection, setSelection] = useState<OptionSelection>(group.selection);
  const [isRequired, setIsRequired] = useState(group.isRequired);
  const [error, setError] = useState<string | null>(null);
  const confirm = useConfirm();
  const { mutate: save, loading } = useMutation((body: Parameters<typeof servicesApi.updateOptionGroup>[1]) =>
    servicesApi.updateOptionGroup(group.id, body),
  );
  const { run: remove } = useAction(() => servicesApi.removeOptionGroup(group.id));
  const dirty = name !== group.name || selection !== group.selection || isRequired !== group.isRequired;

  async function handleSave() {
    const parsed = parseWith(optionGroupUpdateSchema, { name, selection, isRequired });
    if (!parsed.ok) {
      setError(Object.values(parsed.errors)[0] ?? 'Revisa los datos');
      return;
    }
    setError(null);
    if ((await save(parsed.data)) !== undefined) {
      toastSuccess('Grupo guardado');
      onChanged();
    }
  }

  async function handleRemove() {
    if (!(await confirm({ title: `¿Quitar el grupo "${group.name}"?`, description: 'Se quitan también sus opciones.', confirmLabel: 'Quitar' }))) return;
    if ((await remove()).ok) {
      toastSuccess('Grupo quitado');
      onChanged();
    }
  }

  return (
    <Card className="gap-4 p-4">
      <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr]">
        <TextField label="Nombre del grupo" value={name} onChange={(e) => setName(e.target.value)} />
        <Select label="Selección" value={selection} onValueChange={(v) => setSelection(v as OptionSelection)} options={SELECTION_OPTIONS} />
      </div>
      <SwitchField label="Obligatorio" description="El cliente o el vendedor debe elegir una opción." checked={isRequired} onCheckedChange={setIsRequired} />
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <Button variant="success" size="sm" disabled={!dirty} loading={loading} onClick={() => void handleSave()}>
          Guardar grupo
        </Button>
        <Button variant="danger-outline" size="sm" onClick={() => void handleRemove()}>
          <Trash2 aria-hidden="true" />
          Quitar grupo
        </Button>
      </div>
      <ul className="flex flex-col gap-2">
        {group.options.map((option) => (
          <OptionRow key={`${option.id}-${option.label}-${option.surchargeCents}-${option.isActive}`} option={option} onChanged={onChanged} />
        ))}
      </ul>
      <AddOption groupId={group.id} onAdded={onChanged} />
    </Card>
  );
}
