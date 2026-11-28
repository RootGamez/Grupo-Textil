/** La API puede devolver un arreglo directo o un envoltorio paginado; el CMS acepta ambos. */
export function asArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) return value as T[];
  if (value && typeof value === 'object') {
    const record = value as { items?: unknown; rows?: unknown };
    if (Array.isArray(record.items)) return record.items as T[];
    if (Array.isArray(record.rows)) return record.rows as T[];
  }
  return [];
}
