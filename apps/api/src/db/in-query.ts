/**
 * D1 admite como máximo 100 variables por consulta: los `IN (?, …)` con muchos
 * ids se parten en lotes. `buildSql` recibe los placeholders del lote; los
 * binds extra (`prefixBinds`) van ANTES de los ids en el SQL.
 */
const IN_CHUNK_SIZE = 80;

export async function selectIn<T>(
  db: D1Database,
  buildSql: (placeholders: string) => string,
  ids: readonly number[],
  prefixBinds: readonly unknown[] = [],
): Promise<T[]> {
  const rows: T[] = [];
  for (let start = 0; start < ids.length; start += IN_CHUNK_SIZE) {
    const chunk = ids.slice(start, start + IN_CHUNK_SIZE);
    const placeholders = chunk.map(() => '?').join(',');
    const { results } = await db
      .prepare(buildSql(placeholders))
      .bind(...prefixBinds, ...chunk)
      .all<T>();
    rows.push(...results);
  }
  return rows;
}
