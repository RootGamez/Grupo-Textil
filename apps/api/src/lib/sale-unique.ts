/**
 * Clasifica un error de D1 por la restricción UNIQUE que saltó. El mensaje trae
 * `UNIQUE constraint failed: <tabla>.<columna>[, ...]`.
 */
export type UniqueClash = 'client_uuid' | 'receipt' | 'order_number' | 'other_unique' | null;

export function classifyUniqueClash(err: unknown): UniqueClash {
  const message = err instanceof Error ? err.message : '';
  if (!message.includes('UNIQUE constraint failed')) return null;
  if (message.includes('client_uuid')) return 'client_uuid';
  if (message.includes('receipt_')) return 'receipt';
  if (/orders\.(number|code)/.test(message)) return 'order_number';
  return 'other_unique';
}

/** Reintentos ante colisión de correlativo (receipt_seq / número de pedido). */
export const MAX_NUMBERING_ATTEMPTS = 4;
