/**
 * ¿El registro tiene historial que impida borrarlo? `sql` es un
 * `SELECT (...) AS has_history` cuyos `?` valen todos `id` (varias subconsultas
 * EXISTS sobre tablas distintas). Se usa para decidir borrar vs desactivar.
 */
export async function hasHistory(db: D1Database, sql: string, id: number): Promise<boolean> {
  const placeholders = sql.match(/\?/g) ?? [];
  const row = await db
    .prepare(sql)
    .bind(...placeholders.map(() => id))
    .first<{ has_history: number }>();
  return Boolean(row?.has_history);
}
