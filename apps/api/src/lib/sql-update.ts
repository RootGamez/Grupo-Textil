import { badRequest } from './http-error';

type Column = string | number | boolean | null | undefined;

/** Columnas escalares de un PATCH: las `undefined` no se tocan, los booleans pasan a 0/1. */
export function definedColumns(columns: Record<string, Column>): Array<[string, string | number | null]> {
  return Object.entries(columns)
    .filter((entry): entry is [string, string | number | boolean | null] => entry[1] !== undefined)
    .map(([name, value]) => [name, typeof value === 'boolean' ? (value ? 1 : 0) : value]);
}

/**
 * UPDATE parcial con `RETURNING *`. `table` y los nombres de columna salen de
 * constantes del código (nunca de input del usuario); los valores van como binds.
 * `rawSet` agrega asignaciones fijas, p. ej. `updated_at = datetime('now')`.
 */
export function buildPatch(
  db: D1Database,
  table: string,
  id: number,
  columns: Record<string, Column>,
  rawSet = '',
): D1PreparedStatement {
  const entries = definedColumns(columns);
  const sets = [...entries.map(([name]) => `${name} = ?`), ...(rawSet ? [rawSet] : [])];
  if (sets.length === 0) throw badRequest('No hay campos para actualizar');
  return db
    .prepare(`UPDATE ${table} SET ${sets.join(', ')} WHERE id = ? RETURNING *`)
    .bind(...entries.map(([, value]) => value), id);
}
