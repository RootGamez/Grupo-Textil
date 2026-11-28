/** Lógica pura de caja: resumen en vivo, diferencia contado vs esperado. */
import { formatPEN, type CashSessionSummary } from '@fa/shared';
import type { CashSessionView } from './types';

/** Resumen en vivo (solo existe con caja abierta o cerrada cuadrada); null si no hay efectivo esperado. */
export function liveSummary(view: CashSessionView): CashSessionSummary | null {
  return 'expectedCashCents' in view.summary ? view.summary : null;
}

/** contado − esperado (negativo = faltante); null si falta alguno. */
export function cashDifference(expectedCents: number | null, countedCents: number | null): number | null {
  if (expectedCents === null || countedCents === null) return null;
  return countedCents - expectedCents;
}

export type DifferenceTone = 'ok' | 'short' | 'over';

export interface DifferenceInfo {
  tone: DifferenceTone;
  text: string;
}

/** "Cuadra", "Faltan S/ 5.00" o "Sobran S/ 2.00": texto y tono (el color nunca va solo). */
export function differenceInfo(diffCents: number): DifferenceInfo {
  if (diffCents === 0) return { tone: 'ok', text: 'La caja cuadra' };
  if (diffCents < 0) return { tone: 'short', text: `Faltan ${formatPEN(-diffCents)}` };
  return { tone: 'over', text: `Sobran ${formatPEN(diffCents)}` };
}
