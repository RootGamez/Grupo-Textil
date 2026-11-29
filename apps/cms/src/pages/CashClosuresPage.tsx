import { useState } from 'react';
import { addLocalDays, todayLocal } from '@fa/shared';
import { CashHistory } from '../components/ops/cash/CashHistory';
import { CashSummaryCard } from '../components/ops/cash/CashSummaryCard';
import { CloseRegisterForm } from '../components/ops/cash/CloseRegisterForm';
import { PageHeader } from '../components/ops/PageHeader';
import { QueryState, StallPicker } from '../components/ops/shared';
import { SectionTitle } from '../components/ops/Stitched';
import { OpenRegisterPanel } from '../components/pos/OpenRegisterPanel';
import { EmptyState } from '../components/ui/EmptyState';
import { useAsync } from '../hooks/useAsync';
import { differenceInfo, liveSummary } from '../lib/ops/cash';
import { useActiveLocation, useCurrentSession } from '../lib/ops/hooks';
import type { CashSessionView } from '../lib/ops/types';
import { fetchCashSessions } from '../lib/opsApi';

const HISTORY_DAYS = 30;

function ClosedNotice({ view }: { view: CashSessionView }) {
  const snapshot = view.closeSnapshot;
  const diff = snapshot?.reconciled ? differenceInfo(snapshot.differenceCents) : null;
  return (
    <div role="status" className="rounded-xl border-2 border-dashed border-[#0a6aa8]/45 bg-white px-4 py-3 text-[#08507f]">
      <p className="font-display text-lg font-extrabold uppercase">Caja cerrada</p>
      <p className="text-sm">{diff ? diff.text : 'Se cerró sin cuadrar el efectivo.'}</p>
    </div>
  );
}

/** /caja: abrir, ver el efectivo esperado y cerrar (cuadrando o no), con historial. */
export default function CashClosuresPage() {
  const active = useActiveLocation();
  const session = useCurrentSession(active.locationId);
  const [closed, setClosed] = useState<CashSessionView | null>(null);
  const today = todayLocal();
  const history = useAsync(
    () => (active.locationId === null ? Promise.resolve([]) : fetchCashSessions(active.locationId, addLocalDays(today, -HISTORY_DAYS), today)),
    [active.locationId, closed?.id, session.data?.id],
  );

  if (!active.loading && !active.error && !active.location) {
    return <EmptyState title="Sin puesto asignado" description="Pide a un administrador que te asigne un puesto." />;
  }
  const live = session.data ? liveSummary(session.data) : null;

  return (
    <div className="mx-auto grid max-w-2xl gap-4">
      <PageHeader title="Caja" subtitle={active.location?.name} actions={<StallPicker active={active} />} />
      <QueryState loading={active.loading || session.loading} error={active.error ?? session.error} onRetry={() => { active.retry(); session.refetch(); }}>
        {closed && <ClosedNotice view={closed} />}
        {active.location && session.data === null && (
          <OpenRegisterPanel
            stallName={active.location.name}
            locationId={active.isAdmin ? active.location.id : undefined}
            onOpened={() => {
              setClosed(null);
              session.refetch();
            }}
          />
        )}
        {session.data && live && (
          <>
            <CashSummaryCard summary={live} expectedCashCents={live.expectedCashCents} />
            <CloseRegisterForm
              sessionId={session.data.id}
              expectedCashCents={live.expectedCashCents}
              onClosed={(view) => {
                setClosed(view);
                session.refetch();
              }}
            />
          </>
        )}
      </QueryState>
      <SectionTitle>Últimos {HISTORY_DAYS} días</SectionTitle>
      <QueryState loading={history.loading} error={history.error} onRetry={history.refetch} skeletonClass="h-32">
        {history.data && history.data.length > 0 ? <CashHistory sessions={history.data} /> : <EmptyState title="Sin cajas en este período" />}
      </QueryState>
    </div>
  );
}
