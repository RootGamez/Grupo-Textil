import { useEffect, useState } from 'react';
import { Search, UserPlus, X } from 'lucide-react';
import type { Customer } from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { createCustomer, searchCustomers } from '../../lib/opsApi';
import type { CustomerRef } from '../../lib/posCartInput';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { toastSuccess } from '../../store/toastStore';

const SEARCH_DELAY_MS = 300;
const MIN_SEARCH_CHARS = 2;

const toRef = (customer: Customer): CustomerRef => ({
  id: customer.id,
  name: customer.name,
  phone: customer.phone,
  document: customer.documentNumber,
});

interface CustomerPickerProps {
  customer: CustomerRef | null;
  onChange: (customer: CustomerRef | null) => void;
  /** Un pedido exige cliente: oculta "sin cliente". */
  required?: boolean;
}

function useCustomerSearch(query: string): Customer[] {
  const [results, setResults] = useState<Customer[]>([]);
  useEffect(() => {
    if (query.trim().length < MIN_SEARCH_CHARS) {
      setResults([]);
      return undefined;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      searchCustomers(query.trim())
        .then((rows) => !cancelled && setResults(rows.slice(0, 6)))
        .catch(() => !cancelled && setResults([]));
    }, SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);
  return results;
}

/** Buscar un cliente por nombre/teléfono, usar un nombre suelto o guardarlo en el CRM. */
export function CustomerPicker({ customer, onChange, required }: CustomerPickerProps) {
  const [query, setQuery] = useState('');
  const results = useCustomerSearch(query);
  const save = useMutation(createCustomer);

  if (customer) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border-2 border-[#0a6aa8]/30 bg-card px-3 py-2">
        <div className="min-w-0">
          <p className="truncate font-semibold text-[#0a6aa8]">{customer.name}</p>
          <p className="truncate text-xs text-text-muted">{[customer.phone, customer.document].filter(Boolean).join(' · ') || 'Sin datos de contacto'}</p>
        </div>
        <button type="button" aria-label="Quitar cliente" onClick={() => onChange(null)} className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-muted">
          <X className="size-5" aria-hidden="true" />
        </button>
      </div>
    );
  }

  async function saveAsCustomer() {
    const created = await save.mutate({ name: query.trim(), phone: '', documentNumber: '', organization: '', type: 'persona', notes: '' });
    if (created) {
      toastSuccess('Cliente guardado');
      onChange(toRef(created));
    }
  }

  const typed = query.trim();
  return (
    <div className="grid gap-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
        <Input
          aria-label="Cliente"
          placeholder={required ? 'Nombre o teléfono del cliente' : 'Cliente (opcional)'}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="min-h-12 pl-9"
        />
      </div>
      {results.map((row) => (
        <button key={row.id} type="button" onClick={() => onChange(toRef(row))} className="min-h-12 cursor-pointer rounded-lg border-2 border-border bg-card px-3 py-2 text-left hover:border-[#0a6aa8]/50">
          <span className="block font-semibold text-[#0a6aa8]">{row.name}</span>
          <span className="block text-xs text-text-muted">{[row.phone, row.organization].filter(Boolean).join(' · ')}</span>
        </button>
      ))}
      {typed.length >= MIN_SEARCH_CHARS && (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => onChange({ id: null, name: typed, phone: '', document: '' })}>
            Usar «{typed}»
          </Button>
          <Button variant="success-outline" size="sm" loading={save.loading} onClick={saveAsCustomer}>
            <UserPlus aria-hidden="true" /> Guardar cliente
          </Button>
        </div>
      )}
    </div>
  );
}
