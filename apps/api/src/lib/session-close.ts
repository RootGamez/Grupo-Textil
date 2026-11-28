import type { CashSessionRow } from '../db/opsRows';
import { conflict } from './http-error';
import { buildCloseSnapshot, expectedForSnapshot } from './session-snapshot';
import { computeSessionSummary, SESSION_FINGERPRINT_SQL, sessionFingerprint } from './session-summary';

const MAX_CLOSE_ATTEMPTS = 3;

export interface CloseInput {
  /** `null` = cierre sin cuadrar: no se guarda esperado ni contado. */
  countedCashCents: number | null;
  notes: string;
  closedBy: number;
}

/** Mismo formato que `datetime('now')` de SQLite (UTC, sin zona). */
function nowSqliteUtc(): string {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * Cierra la caja guardando el snapshot. El UPDATE solo aplica si la huella de
 * ventas/abonos/gastos sigue igual a la usada en el resumen; si cambió entre
 * medio se recalcula (hasta 3 veces). El cierre es atómico y el snapshot nunca
 * queda desfasado.
 */
export async function closeCashSession(
  db: D1Database,
  session: CashSessionRow,
  input: CloseInput,
): Promise<CashSessionRow> {
  const notes = [session.notes, input.notes].filter((part) => part.length > 0).join(' — ');
  for (let attempt = 0; attempt < MAX_CLOSE_ATTEMPTS; attempt += 1) {
    const fingerprint = await sessionFingerprint(db, session.id);
    const summary = await computeSessionSummary(db, session);
    const closedAt = nowSqliteUtc();
    const snapshot = buildCloseSnapshot(summary, closedAt, input.countedCashCents);
    const closed = await db
      .prepare(
        `UPDATE cash_sessions
            SET closed_at = ?2, closed_by = ?3, counted_cash_cents = ?4, expected_cash_cents = ?5,
                notes = ?6, close_snapshot_json = ?7
          WHERE id = ?1 AND closed_at IS NULL AND ${SESSION_FINGERPRINT_SQL} = ?8
        RETURNING *`,
      )
      .bind(
        session.id,
        closedAt,
        input.closedBy,
        input.countedCashCents,
        expectedForSnapshot(snapshot),
        notes,
        JSON.stringify(snapshot),
        fingerprint,
      )
      .first<CashSessionRow>();
    if (closed) return closed;

    const current = await db
      .prepare('SELECT closed_at FROM cash_sessions WHERE id = ?')
      .bind(session.id)
      .first<{ closed_at: string | null }>();
    if (current?.closed_at) throw conflict('La caja ya está cerrada');
  }
  throw conflict('La caja cambió mientras se cerraba, intenta de nuevo');
}
