import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { formatPEN, todayLocal, type Expense } from '@fa/shared';
import { ExpenseDialog } from '../components/ops/expenses/ExpenseDialog';
import { ExpenseList } from '../components/ops/expenses/ExpenseList';
import { PageHeader } from '../components/ops/PageHeader';
import { QueryState, StatTile } from '../components/ops/shared';
import { Button } from '../components/ui/Button';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { DateRangePicker, type DateRange } from '../components/ui/DateRangePicker';
import { EmptyState } from '../components/ui/EmptyState';
import { Select } from '../components/ui/Select';
import { useAsync } from '../hooks/useAsync';
import { useActiveLocation, usePaymentMethods } from '../lib/ops/hooks';
import { flattenCategories } from '../lib/ops/expenseView';
import { EXPENSES_PAGE_SIZE, deleteExpense, fetchExpenseCategories, fetchExpenses } from '../lib/opsApi';
import { toastError, toastSuccess } from '../store/toastStore';

const ALL = '';

function monthRange(): DateRange {
  const today = todayLocal();
  return { from: `${today.slice(0, 7)}-01`, to: today };
}

/** /gastos (admin): registrar y revisar gastos por día, puesto y categoría. */
export default function ExpensesPage() {
  const active = useActiveLocation();
  const { methods } = usePaymentMethods();
  const confirm = useConfirm();
  const [range, setRange] = useState<DateRange>(monthRange);
  const [stall, setStall] = useState(ALL);
  const [category, setCategory] = useState(ALL);
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<Expense | 'new' | null>(null);
  const categories = useAsync(fetchExpenseCategories, []);
  const result = useAsync(
    () =>
      fetchExpenses({
        from: range.from,
        to: range.to,
        locationId: stall === ALL ? null : Number(stall),
        categoryId: category === ALL ? null : Number(category),
        page,
      }),
    [range.from, range.to, stall, category, page],
  );

  const flat = useMemo(() => flattenCategories(categories.data ?? []), [categories.data]);
  const labelOf = (id: number) => flat.find((c) => c.id === id)?.label ?? 'Sin categoría';
  const stallOf = (id: number | null) => (id === null ? 'General' : (active.locations.find((l) => l.id === id)?.name ?? 'Puesto'));
  const methodOf = (key: string) => methods.find((m) => m.key === key)?.label ?? key;
  const pages = Math.max(1, Math.ceil((result.data?.total ?? 0) / EXPENSES_PAGE_SIZE));

  const remove = async (expense: Expense) => {
    const ok = await confirm({ title: '¿Eliminar este gasto?', description: `${formatPEN(expense.amountCents)} · ${labelOf(expense.categoryId)}. Saldrá de los reportes y del efectivo esperado.`, confirmLabel: 'Eliminar' });
    if (!ok) return;
    try {
      await deleteExpense(expense.id);
      toastSuccess('Gasto eliminado');
      result.refetch();
    } catch (error) {
      toastError(error instanceof Error ? error.message : 'No se pudo eliminar');
    }
  };

  return (
    <div className="grid gap-4">
      <PageHeader
        title="Gastos"
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/gastos/categorias">Categorías</Link>
            </Button>
            <Button variant="success" onClick={() => setTarget('new')}>
              <Plus aria-hidden="true" /> Nuevo gasto
            </Button>
          </>
        }
      />
      <div className="grid gap-3 md:grid-cols-3">
        <DateRangePicker label="Fechas" value={range} onValueChange={(value) => { setRange(value); setPage(1); }} max={todayLocal()} />
        <Select label="Puesto" value={stall} onValueChange={(value) => { setStall(value); setPage(1); }} options={[{ value: ALL, label: 'Todos' }, ...active.locations.map((l) => ({ value: String(l.id), label: l.name }))]} />
        <Select label="Categoría" value={category} onValueChange={(value) => { setCategory(value); setPage(1); }} options={[{ value: ALL, label: 'Todas' }, ...flat.map((c) => ({ value: String(c.id), label: c.label }))]} />
      </div>
      <StatTile label="Total del filtro" value={formatPEN(result.data?.totalCents ?? 0)} hint={`${result.data?.total ?? 0} gastos`} />
      <QueryState loading={result.loading && !result.data} error={result.error} onRetry={result.refetch} skeletonClass="h-64">
        {result.data && result.data.items.length > 0 ? (
          <ExpenseList items={result.data.items} dayTotals={result.data.dayTotals} categoryLabel={labelOf} stallLabel={stallOf} methodLabel={methodOf} onEdit={setTarget} onDelete={remove} />
        ) : (
          <EmptyState title="No hay gastos con este filtro" />
        )}
      </QueryState>
      {pages > 1 && (
        <div className="flex items-center justify-between">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Anterior</Button>
          <span className="text-sm text-text-muted">Página {page} de {pages}</span>
          <Button variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Siguiente</Button>
        </div>
      )}
      <ExpenseDialog
        target={target}
        categories={categories.data ?? []}
        locations={active.locations}
        methods={methods}
        defaultLocationId={null}
        onClose={() => setTarget(null)}
        onSaved={result.refetch}
      />
    </div>
  );
}
