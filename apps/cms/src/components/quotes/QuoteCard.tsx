import { MessageCircle, Phone } from 'lucide-react';
import { BRAND, QUOTE_STATUSES, buildWhatsappUrl, formatPEN, type QuoteRecord, type QuoteStatus } from '@fa/shared';
import { formatDateTime, whatsappDigits } from '../../lib/format';
import { Badge, type BadgeProps } from '../ui/badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/card';

export const QUOTE_STATUS_LABELS: Record<QuoteStatus, string> = {
  new: 'Nueva',
  contacted: 'Contactada',
  won: 'Ganada',
  lost: 'Perdida',
};

const STATUS_VARIANT: Record<QuoteStatus, NonNullable<BadgeProps['variant']>> = {
  new: 'primary',
  contacted: 'info',
  won: 'success',
  lost: 'muted',
};

/** Mensaje para escribirle al cliente por WhatsApp desde la bandeja. */
export function followUpMessage(quote: QuoteRecord): string {
  const name = quote.customerName.trim();
  return `Hola${name ? ` ${name}` : ''}, te escribimos de ${BRAND.name} por tu cotización ${quote.code}. ¿Te ayudamos a confirmarla?`;
}

function whatsappLink(quote: QuoteRecord): string | null {
  const digits = whatsappDigits(quote.phone);
  if (digits.length < 8) return null;
  return buildWhatsappUrl(digits, followUpMessage(quote));
}

interface QuoteCardProps {
  quote: QuoteRecord;
  busy: boolean;
  onStatus: (quote: QuoteRecord, status: QuoteStatus) => void;
}

/** Una cotización de la web: cliente, líneas con su precio estimado y acciones de seguimiento. */
export function QuoteCard({ quote, busy, onStatus }: QuoteCardProps) {
  const link = whatsappLink(quote);
  return (
    <Card className="gap-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-ink">
            {quote.customerName || 'Sin nombre'} <span className="font-display text-lg font-bold tracking-wider text-navy">· {quote.code}</span>
          </p>
          <p className="flex flex-wrap items-center gap-x-3 text-sm text-text-muted">
            {quote.phone ? (
              <a className="inline-flex min-h-11 items-center gap-1 font-medium text-blue-d hover:underline" href={`tel:${quote.phone.replace(/\s/g, '')}`}>
                <Phone className="size-4" aria-hidden="true" />
                {quote.phone}
              </a>
            ) : (
              <span>Sin teléfono</span>
            )}
            <span>{formatDateTime(quote.createdAt)}</span>
          </p>
        </div>
        <Badge variant={STATUS_VARIANT[quote.status]}>{QUOTE_STATUS_LABELS[quote.status]}</Badge>
      </div>

      <ul className="flex flex-col divide-y divide-border rounded-md border border-border bg-white text-sm">
        {quote.lines.map((line, index) => (
          <li key={`${quote.id}-${index}`} className="flex items-start justify-between gap-3 px-3 py-2">
            <span className="min-w-0">
              <span className="font-medium text-ink">
                {line.quantity} × {line.name}
              </span>
              {line.variantLabel && <span className="text-text-muted"> ({line.variantLabel})</span>}
              {line.options.length > 0 && <span className="block text-text-muted">{line.options.map((o) => o.label).join(', ')}</span>}
            </span>
            <span className="shrink-0 font-semibold tabular-nums text-ink">
              {line.lineTotalCents === null ? 'A confirmar' : formatPEN(line.lineTotalCents)}
            </span>
          </li>
        ))}
      </ul>

      {quote.note && <p className="rounded-md bg-muted p-2 text-sm text-ink">“{quote.note}”</p>}

      <p className="text-right text-sm text-text-muted">
        Total estimado{' '}
        <strong className="font-display text-2xl tabular-nums text-navy">{formatPEN(quote.estimatedTotalCents)}</strong>
        {quote.hasUnpricedLines && <span className="block">Hay líneas sin precio: se confirman al contactar.</span>}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        {link && (
          <Button asChild size="sm">
            <a href={link} target="_blank" rel="noreferrer">
              <MessageCircle aria-hidden="true" />
              Escribir por WhatsApp
            </a>
          </Button>
        )}
        {QUOTE_STATUSES.filter((status) => status !== quote.status).map((status) => (
          <Button key={status} variant="outline" size="sm" disabled={busy} onClick={() => onStatus(quote, status)}>
            Marcar {QUOTE_STATUS_LABELS[status].toLowerCase()}
          </Button>
        ))}
      </div>
    </Card>
  );
}
