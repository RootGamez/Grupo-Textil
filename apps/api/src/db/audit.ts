/**
 * Firma de autoría en SQL. Los nombres se resuelven con subconsultas por clave
 * primaria dentro del mismo SELECT (una sola consulta por lista, sin N+1) y el
 * alias de la tabla puede ser cualquiera: `auditNames('s')`.
 */
import type { AuditStamp, CreatorStamp } from '@fa/shared';

/** Nombres que se añaden al `SELECT alias.*` de las filas con firma. */
export interface AuditNameCols {
  created_by_name?: string | null;
  edited_by_name?: string | null;
}

const nameOf = (alias: string, column: string, as: string): string =>
  `(SELECT u.name FROM users u WHERE u.id = ${alias}.${column}) AS ${as}`;

/** `created_by_name` (+ `edited_by_name` si el registro es editable, columna `updated_by`). */
export const auditNames = (alias: string, { editable = false } = {}): string =>
  [nameOf(alias, 'created_by', 'created_by_name'), ...(editable ? [nameOf(alias, 'updated_by', 'edited_by_name')] : [])].join(', ');

export const mapCreator = (r: AuditNameCols): CreatorStamp => ({ createdByName: r.created_by_name ?? null });

/** `editedAt` = fecha de la última edición, o null si el registro nunca se editó. */
export const mapAudit = (r: AuditNameCols & { updated_by: number | null }, editedAt: string | null): AuditStamp => ({
  ...mapCreator(r),
  editedAt,
  editedBy: r.updated_by,
  editedByName: r.edited_by_name ?? null,
});
