import { useMemo, useState } from 'react';
import { formatPEN, todayLocal, type Expense, type ExpenseCategoryNode, type Location, type PaymentMethod } from '@fa/shared';
import { useMutation } from '../../../hooks/useMutation';
import { flattenCategories, parseAmountText } from '../../../lib/ops/expenseView';
import { createExpense, updateExpense } from '../../../lib/opsApi';
import { toastSuccess } from '../../../store/toastStore';
import { Button } from '../../ui/Button';
import { DatePicker } from '../../ui/DatePicker';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../../ui/dialog';
import { TextField } from '../../ui/FormField';
import { Select } from '../../ui/Select';
import { SwitchField } from '../../ui/Switch';
import { Chip } from '../shared';

interface ExpenseDialogProps {
  /** null = cerrado; `{}` = nuevo; un gasto = editar. */
  target: Expense | 'new' | null;
  categories: ExpenseCategoryNode[];
  locations: Location[];
  methods: PaymentMethod[];
  /** Puesto sugerido para un gasto nuevo. */
  defaultLocationId: number | null;
  onClose: () => void;
  onSaved: () => void;
}

const GENERAL = '';

function Body({ expense, categories, locations, methods, defaultLocationId, onClose, onSaved }: Omit<ExpenseDialogProps, 'target'> & { expense: Expense | null }) {
  const options = useMemo(() => flattenCategories(categories).filter((c) => c.isActive || c.id === expense?.categoryId), [categories, expense]);
  const [date, setDate] = useState(expense?.date ?? todayLocal());
  const [amountText, setAmountText] = useState(expense ? String(expense.amountCents / 100) : '');
  const [categoryId, setCategoryId] = useState(expense ? String(expense.categoryId) : '');
  const [stall, setStall] = useState(expense ? (expense.locationId === null ? GENERAL : String(expense.locationId)) : defaultLocationId === null ? GENERAL : String(defaultLocationId));
  const [methodKey, setMethodKey] = useState(expense?.paymentMethod ?? methods.find((m) => m.key === 'efectivo')?.key ?? methods[0]?.key ?? 'efectivo');
  const [fromRegister, setFromRegister] = useState(expense?.paidFromRegister ?? false);
  const [description, setDescription] = useState(expense?.description ?? '');
  const save = useMutation((input: Parameters<typeof createExpense>[0]) => (expense ? updateExpense(expense.id, input) : createExpense(input)));
  const amount = parseAmountText(amountText);
  const isCash = methods.find((m) => m.key === methodKey)?.isCash ?? false;
  const canRegister = isCash && stall !== GENERAL;
  const ready = amount.cents !== null && categoryId !== '';

  async function submit() {
    if (amount.cents === null) return;
    const saved = await save.mutate({
      date,
      amountCents: amount.cents,
      categoryId: Number(categoryId),
      locationId: stall === GENERAL ? null : Number(stall),
      description: description.trim(),
      paymentMethod: methodKey,
      paidFromRegister: canRegister && fromRegister,
    });
    if (saved) {
      toastSuccess(expense ? 'Gasto actualizado' : 'Gasto registrado');
      onSaved();
      onClose();
    }
  }

  return (
    <>
      <DialogTitle>{expense ? 'Editar gasto' : 'Nuevo gasto'}</DialogTitle>
      <DialogDescription className="sr-only">Registra un gasto del negocio o de un puesto.</DialogDescription>
      <TextField
        label="Monto (puedes sumar: 12+10)"
        inputMode="decimal"
        value={amountText}
        onChange={(event) => setAmountText(event.target.value)}
        error={amount.error ?? undefined}
        hint={amount.isExpression && amount.cents !== null ? `= ${formatPEN(amount.cents)}` : undefined}
      />
      <Select label="Categoría" value={categoryId} onValueChange={setCategoryId} placeholder="Elige una categoría" options={options.map((c) => ({ value: String(c.id), label: c.label }))} />
      <Select label="Puesto" value={stall} onValueChange={setStall} options={[{ value: GENERAL, label: 'General (todo el negocio)' }, ...locations.map((l) => ({ value: String(l.id), label: l.name }))]} />
      <DatePicker label="Fecha" value={date} onValueChange={setDate} max={todayLocal()} />
      <section aria-label="Método de pago" className="flex flex-wrap gap-2">
        {methods.map((method) => (
          <Chip key={method.key} selected={method.key === methodKey} onClick={() => setMethodKey(method.key)} className="flex-1">
            {method.label}
          </Chip>
        ))}
      </section>
      {canRegister && <SwitchField label="Pagado con efectivo de la caja" description="Descuenta del efectivo esperado de la caja abierta." checked={fromRegister} onCheckedChange={setFromRegister} variant="card" />}
      <TextField label="Detalle (opcional)" value={description} maxLength={200} onChange={(event) => setDescription(event.target.value)} />
      <Button size="lg" loading={save.loading} disabled={!ready} onClick={submit} className="w-full">
        {expense ? 'Guardar cambios' : 'Registrar gasto'}
      </Button>
    </>
  );
}

export function ExpenseDialog({ target, ...rest }: ExpenseDialogProps) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && rest.onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto">
        {target !== null && <Body key={target === 'new' ? 'new' : target.id} expense={target === 'new' ? null : target} {...rest} />}
      </DialogContent>
    </Dialog>
  );
}
