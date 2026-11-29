import { Link } from 'react-router-dom';
import { Banknote } from 'lucide-react';
import { formatPEN } from '@fa/shared';
import { liveSummary } from '../../lib/ops/cash';
import type { CashSessionView } from '../../lib/ops/types';
import { formatLimaDateTime } from '../../lib/receiptData';

interface SessionBarProps {
  stallName: string;
  session: CashSessionView;
}

/** Franja con el puesto y la caja abierta; enlaza al cierre. */
export function SessionBar({ stallName, session }: SessionBarProps) {
  const summary = liveSummary(session);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-dashed border-[#0a6aa8]/45 bg-white px-4 py-2.5 text-[#08507f]">
      <p className="font-display text-base font-extrabold uppercase tracking-wide">{stallName}</p>
      <p className="text-sm">
        Caja abierta {formatLimaDateTime(session.openedAt)}
        {summary && (
          <>
            {' '}
            · Efectivo esperado <b className="tabular-nums">{formatPEN(summary.expectedCashCents)}</b>
          </>
        )}
      </p>
      <Link
        to="/caja"
        className="inline-flex min-h-11 items-center gap-1.5 font-display text-sm font-extrabold uppercase text-[#0a6aa8] underline-offset-4 hover:underline"
      >
        <Banknote className="size-4" aria-hidden="true" /> Caja
      </Link>
    </div>
  );
}
