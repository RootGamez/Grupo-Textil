import { useState } from 'react';
import type { ExpenseCategory } from '@fa/shared';
import { useMutation } from '../../../hooks/useMutation';
import { createExpenseCategory, updateExpenseCategory } from '../../../lib/opsApi';
import { toastSuccess } from '../../../store/toastStore';
import { Button } from '../../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../ui/dialog';
import { TextField } from '../../ui/FormField';

/** `new` = categoría principal; `{ parent }` = subcategoría de ese padre; una categoría = editarla. */
export type CategoryTarget = 'new' | { parent: ExpenseCategory } | ExpenseCategory;

interface CategoryDialogProps {
  target: CategoryTarget | null;
  onClose: () => void;
  onSaved: () => void;
}

const DEFAULT_COLOR = '#3aaee8';

const isChild = (target: CategoryTarget): target is { parent: ExpenseCategory } => typeof target === 'object' && 'parent' in target;
const isExisting = (target: CategoryTarget): target is ExpenseCategory => typeof target === 'object' && 'id' in target;

function Body({ target, onClose, onSaved }: { target: CategoryTarget; onClose: () => void; onSaved: () => void }) {
  const existing = isExisting(target) ? target : null;
  const [name, setName] = useState(existing?.name ?? '');
  const [color, setColor] = useState(existing?.color ?? DEFAULT_COLOR);
  const save = useMutation((input: { name: string; color: string }) =>
    existing
      ? updateExpenseCategory(existing.id, input)
      : createExpenseCategory({ ...input, parentId: isChild(target) ? target.parent.id : null }),
  );
  const title = existing ? 'Editar categoría' : isChild(target) ? `Subcategoría de ${target.parent.name}` : 'Nueva categoría';

  async function submit() {
    const saved = await save.mutate({ name: name.trim(), color });
    if (saved) {
      toastSuccess('Categoría guardada');
      onSaved();
      onClose();
    }
  }

  return (
    <>
      <DialogTitle>{title}</DialogTitle>
      <DialogDescription className="sr-only">Nombre y color de la categoría de gastos.</DialogDescription>
      <TextField label="Nombre" value={name} maxLength={60} onChange={(event) => setName(event.target.value)} />
      <label className="flex min-h-12 items-center gap-3 text-sm font-semibold">
        <input type="color" value={color} onChange={(event) => setColor(event.target.value)} className="size-12 cursor-pointer rounded-lg border-2 border-border bg-transparent" />
        Color en los reportes
      </label>
      <Button variant="success" size="lg" loading={save.loading} disabled={name.trim() === ''} onClick={submit} className="w-full">
        Guardar
      </Button>
    </>
  );
}

export function CategoryDialog({ target, onClose, onSaved }: CategoryDialogProps) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>{target !== null && <Body target={target} onClose={onClose} onSaved={onSaved} />}</DialogContent>
    </Dialog>
  );
}
