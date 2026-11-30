import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Phone, Plus, Search } from 'lucide-react';
import { useCustomers, useDebouncedValue } from '../hooks/useCmsData';
import { CUSTOMERS_PAGE_SIZE } from '../lib/customersApi';
import { CUSTOMER_TYPE_LABELS, CustomerFormDialog } from '../components/customers/CustomerFormDialog';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Input } from '../components/ui/Input';
import { PageHeader } from '../components/ui/PageHeader';
import { TableSkeleton } from '../components/ui/Skeleton';

/** CRM básico: busca por nombre, teléfono, DNI/RUC u organización y abre la ficha del cliente. */
export default function CustomersPage() {
  const navigate = useNavigate();
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);
  const search = useDebouncedValue(searchText.trim());
  const { data, loading, error, refetch } = useCustomers(search, page);
  const [creating, setCreating] = useState(false);
  const totalPages = data ? Math.max(1, Math.ceil(data.total / CUSTOMERS_PAGE_SIZE)) : 1;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Clientes"
        description="Quién compra, qué pidió y cuánto debe."
        actions={
          <Button variant="success" onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" />
            Nuevo cliente
          </Button>
        }
      />
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-text-muted" aria-hidden="true" />
        <Input
          type="search"
          aria-label="Buscar clientes"
          placeholder="Buscar por nombre, teléfono, DNI/RUC…"
          className="pl-11"
          value={searchText}
          onChange={(e) => {
            setSearchText(e.target.value);
            setPage(1);
          }}
        />
      </div>

      {loading && !data && <TableSkeleton rows={5} />}
      {error && <ErrorState message={error} onRetry={refetch} />}
      {data && data.items.length === 0 && (
        <EmptyState title={search ? 'No encontramos clientes con esa búsqueda' : 'Aún no hay clientes'} />
      )}
      <ul className="grid gap-2 md:grid-cols-2">
        {(data?.items ?? []).map((customer) => (
          <li key={customer.id}>
            <Link to={`/clientes/${customer.id}`} className="block rounded-lg outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue-d">
              <Card className="gap-1 p-4 transition-shadow hover:shadow-glow">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-ink">
                  {customer.name}
                  <Badge variant="info">{CUSTOMER_TYPE_LABELS[customer.type]}</Badge>
                </p>
                {customer.organization && <p className="text-sm text-text-muted">{customer.organization}</p>}
                <p className="flex flex-wrap gap-x-4 text-sm text-text-muted">
                  {customer.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="size-4" aria-hidden="true" />
                      {customer.phone}
                    </span>
                  )}
                  {customer.documentNumber && <span>{customer.documentNumber.length === 11 ? 'RUC' : 'DNI'} {customer.documentNumber}</span>}
                </p>
              </Card>
            </Link>
          </li>
        ))}
      </ul>

      {data && totalPages > 1 && (
        <nav aria-label="Paginación" className="flex items-center justify-between gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            <ChevronLeft aria-hidden="true" />
            Anterior
          </Button>
          <span className="text-sm text-text-muted">
            Página {page} de {totalPages} · {data.total} clientes
          </span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
            Siguiente
            <ChevronRight aria-hidden="true" />
          </Button>
        </nav>
      )}

      {creating && <CustomerFormDialog customer={null} onClose={() => setCreating(false)} onSaved={(customer) => navigate(`/clientes/${customer.id}`)} />}
    </div>
  );
}
