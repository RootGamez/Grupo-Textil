/** Errores por campo: la clave es la ruta del campo con puntos (`tiers.0.minQty`); '' = error general. */
export type FieldErrors = Record<string, string>;

export type ParseResult<T> = { ok: true; data: T } | { ok: false; errors: FieldErrors };

interface IssueLike {
  path: readonly PropertyKey[];
  message: string;
}

/** Forma mínima de un esquema Zod (el CMS no depende de `zod` directamente: solo usa los de `@fa/shared`). */
export interface SchemaLike<T> {
  safeParse(value: unknown): { success: true; data: T } | { success: false; error: { issues: readonly IssueLike[] } };
}

function pathKey(path: readonly PropertyKey[]): string {
  return path.map(String).join('.');
}

/**
 * Valida con un esquema de `@fa/shared` y devuelve el primer mensaje de cada
 * campo. Los mensajes de los esquemas ya vienen en español.
 */
export function parseWith<T>(schema: SchemaLike<T>, value: unknown): ParseResult<T> {
  const result = schema.safeParse(value);
  if (result.success) return { ok: true, data: result.data };
  const errors: FieldErrors = {};
  for (const issue of result.error.issues) {
    const key = pathKey(issue.path);
    if (!(key in errors)) errors[key] = issue.message;
  }
  return { ok: false, errors };
}

/** Mensaje de un campo, o `undefined` si no tiene error. */
export function fieldError(errors: FieldErrors, ...path: Array<string | number>): string | undefined {
  return errors[path.join('.')];
}

/** Primer error de cualquier campo (para un aviso general cuando el campo no está a la vista). */
export function firstError(errors: FieldErrors): string | undefined {
  return Object.values(errors)[0];
}
