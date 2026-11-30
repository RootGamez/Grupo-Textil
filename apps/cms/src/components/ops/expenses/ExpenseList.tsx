import { Pencil, Trash2 } from 'lucide-react';
import { formatPEN, type Expense, type ExpenseDayTotal } from '@fa/shared';
import { formatLocalDay } from '../../../lib/ops/orderView';
import { Button } from '../../ui/Button';
import { AuditStamp } from '../../common/AuditStamp';

interface ExpenseListProps {
  items: Expense[];
  dayTotals: ExpenseDayTotal[];
  categoryLabel: (id: number) => string;
  stallLabel: (id: number | null) => string;
  methodLabel: (key: string) => string;
  onEdit: (expense: Expense) => void;
  onDelete: (expense: Expense) => void;
}

/** Gastos agrupados por día, con el total del día. */
export function ExpenseList({ items, dayTotals, categoryLabel, stallLabel, methodLabel, onEdit, onDelete }: ExpenseListProps) {
  const days = [...new Set(items.map((item) => item.date))];
  const totalOf = (day: string) => dayTotals.find((entry) => entry.date === day)?.totalCents ?? 0;
  return (
    <div className="grid gap-4">
      {days.map((day) => (
        <section key={day} aria-label={formatLocalDay(day)} className="grid gap-2">
          <div className="flex items-baseline justify-between border-b-2 border-dashed border-[#0a6aa8]/25 pb-1">
            <h3 className="font-display text-sm font-extrabold uppercase tracking-[0.1em] text-[#0a6aa8]">{formatLocalDay(day)}</h3>
            <span className="font-display text-lg font-extrabold tabular-nums text-[#0a6aa8]">{formatPEN(totalOf(day))}</span>
          </div>
          <ul className="grid gap-2">
            {items
              .filter((item) => item.date === day)
              .map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#0a6aa8]/20 bg-card px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="break-words font-semibold">{item.description || categoryLabel(item.categoryId)}</p>
                    {/* Envuelve en vez de cortar: en el celular se perdían el puesto y el método. */}
                    <p className="break-words text-sm text-text-muted">
                      {categoryLabel(item.categoryId)} · {stallLabel(item.locationId)} · {methodLabel(item.paymentMethod)}
                      {item.paidFromRegister ? ' · de caja' : ''}
                    </p>
                    <AuditStamp record={item} gender="m" className="mt-0.5" />
                  </div>
                  <span className="shrink-0 font-display text-xl font-extrabold tabular-nums text-[#0a6aa8]">{formatPEN(item.amountCents)}</span>
                  <Button variant="ghost" size="icon" aria-label="Editar gasto" onClick={() => onEdit(item)}>
                    <Pencil aria-hidden="true" />
                  </Button>
                  <Button variant="danger-outline" size="icon" aria-label="Eliminar gasto" onClick={() => onDelete(item)}>
                    <Trash2 aria-hidden="true" />
                  </Button>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
