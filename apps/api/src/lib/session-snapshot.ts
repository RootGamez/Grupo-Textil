import type { CashCloseSnapshot, CashSessionSummary } from '@fa/shared';

/** Foto inmutable del cierre. Sin cuadrar no se guarda esperado ni diferencia. */
export function buildCloseSnapshot(
  summary: CashSessionSummary,
  closedAt: string,
  countedCashCents: number | null,
): CashCloseSnapshot {
  if (countedCashCents === null) {
    const { expectedCashCents: _expected, ...totals } = summary;
    return { ...totals, reconciled: false, closedAt };
  }
  return {
    ...summary,
    reconciled: true,
    closedAt,
    countedCashCents,
    differenceCents: countedCashCents - summary.expectedCashCents,
  };
}

/** Valor de `cash_sessions.expected_cash_cents`: solo existe al cuadrar. */
export function expectedForSnapshot(snapshot: CashCloseSnapshot): number | null {
  return snapshot.reconciled ? snapshot.expectedCashCents : null;
}
