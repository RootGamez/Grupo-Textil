import { MAX_CENTS, toCents } from '@fa/shared';

/**
 * Texto tipeado en soles ("12", "12.5", "12,50", "S/ 12.50") a céntimos.
 * Devuelve null si está vacío o no es un monto válido (nunca lanza).
 */
export function parseSolesInput(text: string): number | null {
  const cleaned = text.replace(/s\/\.?/gi, '').replace(/\s/g, '').replace(',', '.');
  if (cleaned === '' || !/^\d*\.?\d*$/.test(cleaned) || cleaned === '.') return null;
  const soles = Number(cleaned);
  if (!Number.isFinite(soles)) return null;
  try {
    const cents = toCents(soles);
    return cents <= MAX_CENTS ? cents : null;
  } catch {
    return null;
  }
}

/** Céntimos a texto editable sin símbolo ("1250" -> "12.50"; 0 -> "0"). */
export function centsToInput(cents: number | null): string {
  if (cents === null || !Number.isSafeInteger(cents)) return '';
  if (cents % 100 === 0) return String(cents / 100);
  return (cents / 100).toFixed(2);
}

/** Billetes y monedas frecuentes de Perú para "me dieron": los que superan el total. */
const COMMON_BILLS_CENTS = [1000, 2000, 5000, 10000, 20000] as const;

/** Atajos de efectivo recibido: el total exacto + billetes que lo cubren (máx. 4). */
export function cashQuickAmounts(totalCents: number): number[] {
  if (totalCents <= 0) return [];
  const bills = COMMON_BILLS_CENTS.filter((bill) => bill > totalCents);
  const nextRound = Math.ceil(totalCents / 1000) * 1000;
  const options = new Set<number>([totalCents, ...(nextRound > totalCents ? [nextRound] : []), ...bills]);
  return [...options].sort((a, b) => a - b).slice(0, 4);
}

/** Vuelto = recibido − total; null si no alcanza o no hay monto recibido. */
export function changeFor(totalCents: number, receivedCents: number | null): number | null {
  if (receivedCents === null || receivedCents < totalCents) return null;
  return receivedCents - totalCents;
}
