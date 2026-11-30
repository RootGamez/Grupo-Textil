import { cashStampLines, formatPEN, type CashSession } from '@fa/shared';
import { cashDifference, differenceInfo } from '../../../lib/ops/cash';
import { formatLimaDateTime } from '../../../lib/receiptData';
import { AuditStamp } from '../../common/AuditStamp';

/** Historial de cajas: apertura, esperado vs contado y diferencia (texto + símbolo, no solo color). */
export function CashHistory({ sessions }: { sessions: CashSession[] }) {
  return (
    <ul className="grid gap-2">
      {sessions.map((session) => {
        const diff = cashDifference(session.expectedCashCents, session.countedCashCents);
        const info = diff === null ? null : differenceInfo(diff);
        return (
          <li key={session.id} className="rounded-xl border-2 border-[#0a6aa8]/20 bg-card px-4 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-base font-extrabold uppercase text-[#0a6aa8]">{formatLimaDateTime(session.openedAt)}</p>
              <p className="text-sm font-semibold text-[#08507f]">{session.closedAt ? 'Cerrada' : 'Abierta'}</p>
            </div>
            <p className="text-sm text-text-muted">
              Apertura {formatPEN(session.openingCashCents)}
              {session.expectedCashCents !== null && ` · Esperado ${formatPEN(session.expectedCashCents)}`}
              {session.countedCashCents !== null && ` · Contado ${formatPEN(session.countedCashCents)}`}
            </p>
            {info ? <p className="text-sm font-bold text-[#08507f]">{info.tone === 'ok' ? '✔' : info.tone === 'short' ? '▼' : '▲'} {info.text}</p> : session.closedAt && <p className="text-sm text-text-muted">Cerrada sin cuadrar</p>}
            <AuditStamp lines={cashStampLines(session)} className="mt-1" />
          </li>
        );
      })}
    </ul>
  );
}
