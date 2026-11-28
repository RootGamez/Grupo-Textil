import { useState } from 'react';
import type { QuoteRecord, QuoteStatus } from '@fa/shared';
import { useQuotes } from '../hooks/useCmsData';
import { useMutation } from '../hooks/useMutation';
import { quotesApi } from '../lib/adminApi';
import { toastSuccess } from '../store/toastStore';
import { QUOTE_STATUS_LABELS, QuoteCard } from '../components/quotes/QuoteCard';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { PageHeader } from '../components/ui/PageHeader';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { TableSkeleton } from '../components/ui/Skeleton';

const FILTER_OPTIONS = [
  { value: '', label: 'Todas' },
  { value: 'new', label: QUOTE_STATUS_LABELS.new },
  { value: 'contacted', label: QUOTE_STATUS_LABELS.contacted },
  { value: 'won', label: QUOTE_STATUS_LABELS.won },
  { value: 'lost', label: QUOTE_STATUS_LABELS.lost },
];

/** Bandeja de cotizaciones enviadas desde la web: contactar por WhatsApp y llevar su estado. */
export default function QuotesPage() {
  const [status, setStatus] = useState<'' | QuoteStatus>('new');
  const { data: quotes, loading, error, refetch } = useQuotes(status || undefined);
  const { mutate, loading: saving } = useMutation((id: number, next: QuoteStatus) => quotesApi.setStatus(id, next));

  async function handleStatus(quote: QuoteRecord, next: QuoteStatus) {
    if ((await mutate(quote.id, next)) !== undefined) {
      toastSuccess(`Cotización ${quote.code} marcada como ${QUOTE_STATUS_LABELS[next].toLowerCase()}`);
      refetch();
    }
  }

  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <PageHeader title="Cotizaciones web" description="Lo que los clientes arman en la web. Escríbeles por WhatsApp y lleva el seguimiento." />
      <SegmentedControl aria-label="Filtrar por estado" value={status} onValueChange={(v) => setStatus(v as '' | QuoteStatus)} options={FILTER_OPTIONS} />
      {loading && !quotes && <TableSkeleton rows={3} />}
      {error && <ErrorState message={error} onRetry={refetch} />}
      {quotes && quotes.length === 0 && (
        <EmptyState title="No hay cotizaciones aquí" description={status === 'new' ? 'Cuando alguien cotice desde la web, aparecerá aquí.' : undefined} />
      )}
      <ul className="flex flex-col gap-3">
        {(quotes ?? []).map((quote) => (
          <li key={quote.id}>
            <QuoteCard quote={quote} busy={saving} onStatus={(q, next) => void handleStatus(q, next)} />
          </li>
        ))}
      </ul>
    </div>
  );
}
