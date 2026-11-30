/**
 * Firma de autoría ("Creada por Ana · 30 nov 2026, 17:42"). Funciones puras:
 * la fecha se escribe en la hora de Lima (UTC-5 fijo, sin depender de `Intl`)
 * y el género concuerda con la entidad (venta/caja → femenino; egreso,
 * pedido, movimiento → masculino).
 */
import { LIMA_OFFSET_MINUTES } from './localDate';

export type AuditGender = 'f' | 'm';

export interface AuditStampInput {
  /** Hora de creación, UTC `YYYY-MM-DD HH:MM:SS` (formato de `datetime('now')`). */
  createdAt: string;
  createdByName: string | null;
  /** Hora de la última edición; null/undefined = nunca se editó. */
  editedAt?: string | null;
  editedByName?: string | null;
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'] as const;
const SQLITE_UTC = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;
const MS_PER_MINUTE = 60_000;

const pad = (n: number): string => String(n).padStart(2, '0');

/** `2026-11-30 22:42:00` (UTC) → `30 nov 2026, 17:42` (Lima). Si no se reconoce, devuelve el texto tal cual. */
export function formatAuditDateTime(sqliteUtc: string): string {
  const m = SQLITE_UTC.exec(sqliteUtc);
  if (!m) return sqliteUtc;
  const [, y, mo, d, h, mi, s] = m.map(Number) as [number, number, number, number, number, number, number];
  const lima = new Date(Date.UTC(y, mo - 1, d, h, mi, s) + LIMA_OFFSET_MINUTES * MS_PER_MINUTE);
  return `${lima.getUTCDate()} ${MONTHS[lima.getUTCMonth()]} ${lima.getUTCFullYear()}, ${pad(lima.getUTCHours())}:${pad(lima.getUTCMinutes())}`;
}

const VERBS: Record<AuditGender, { created: string; edited: string }> = {
  f: { created: 'Creada', edited: 'Editada' },
  m: { created: 'Creado', edited: 'Editado' },
};

function line(verb: string, name: string | null | undefined, at: string): string {
  return `${verb}${name ? ` por ${name}` : ''} · ${formatAuditDateTime(at)}`;
}

export interface CashStampInput {
  openedAt: string;
  openedByName: string | null;
  closedAt: string | null;
  closedByName: string | null;
}

/** Cajas: "Abierta por Ana · …" y, si ya cerró, "Cerrada por Luis · …". */
export function cashStampLines(session: CashStampInput): string[] {
  const lines = [line('Abierta', session.openedByName, session.openedAt)];
  if (session.closedAt) lines.push(line('Cerrada', session.closedByName, session.closedAt));
  return lines;
}

/** Una línea por hecho: creación y, si la hubo, la última edición. */
export function auditStampLines(input: AuditStampInput, gender: AuditGender): string[] {
  const verbs = VERBS[gender];
  const lines = [line(verbs.created, input.createdByName, input.createdAt)];
  if (input.editedAt) lines.push(line(verbs.edited, input.editedByName, input.editedAt));
  return lines;
}
