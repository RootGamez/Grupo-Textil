import { Ban } from 'lucide-react';
import { formatPEN, type PaymentMethod } from '@fa/shared';
import type { SaleListRow } from '../../lib/ops/types';
import { formatLimaDateTime, paymentLabel } from '../../lib/receiptData';
import { cn } from '../../lib/utils';
import { AuditStamp } from '../common/AuditStamp';

interface SalesListProps {
  sales: SaleListRow[];
  methods: PaymentMethod[];
  onOpen: (sale: SaleListRow) => void;
}

/** Filas táctiles de ventas: número, hora, cliente, método y total (las anuladas, tachadas y rotuladas). */
export function SalesList({ sales, methods, onOpen }: SalesListProps) {
  return (
    <ul className="grid gap-2">
      {sales.map((sale) => {
        const voided = sale.voidedAt !== null;
        return (
          <li key={sale.id}>
            <button
              type="button"
              onClick={() => onOpen(sale)}
              className="flex min-h-16 w-full cursor-pointer items-center justify-between gap-3 rounded-xl border-2 border-[#0a6aa8]/20 bg-card px-4 py-3 text-left hover:border-[#0a6aa8]/60"
            >
              <span className="min-w-0">
                <span className="flex items-center gap-2 font-display text-lg font-extrabold uppercase text-[#0a6aa8]">
                  {sale.receiptNumber}
                  {voided && (
                    <span className="inline-flex items-center gap-1 rounded bg-[#c13526]/10 px-1.5 py-0.5 text-xs text-[#c13526]">
                      <Ban className="size-3" aria-hidden="true" /> Anulada
                    </span>
                  )}
                </span>
                <span className="block truncate text-sm text-text-muted">
                  {formatLimaDateTime(sale.createdAt)} · {paymentLabel(sale.paymentMethod, methods)}
                  {sale.customerName ? ` · ${sale.customerName}` : ''}
                </span>
                <AuditStamp record={sale} gender="f" className="mt-0.5 truncate" />
              </span>
              <span className={cn('font-display text-xl font-extrabold tabular-nums text-[#0a6aa8]', voided && 'line-through opacity-60')}>
                {formatPEN(sale.totalCents)}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
