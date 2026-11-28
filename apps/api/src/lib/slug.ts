import { slugify } from '@fa/shared';
import { conflict } from './http-error';

export { slugify };

/** Tablas con columna `slug` UNIQUE (valores fijos: se interpolan en el SQL). */
export type SlugTable = 'products' | 'services' | 'categories' | 'locations';

const SLUG_SUFFIX_MAX_TRIES = 50;

async function slugTaken(db: D1Database, table: SlugTable, slug: string, excludeId: number): Promise<boolean> {
  const row = await db
    .prepare(`SELECT id FROM ${table} WHERE slug = ? AND id != ?`)
    .bind(slug, excludeId)
    .first();
  return row !== null;
}

/**
 * Slug para un alta. Si el cliente lo manda y está tomado → 409. Si se deriva
 * del nombre y está tomado, se desambigua con -2, -3… (el slug autogenerado
 * nunca debería hacer fallar el alta por una colisión de nombres parecidos).
 */
export async function resolveCreateSlug(
  db: D1Database,
  table: SlugTable,
  provided: string | undefined,
  name: string,
): Promise<string> {
  if (provided) {
    if (await slugTaken(db, table, provided, 0)) throw conflict('Ya existe un registro con ese slug');
    return provided;
  }
  const base = slugify(name);
  if (!(await slugTaken(db, table, base, 0))) return base;
  for (let n = 2; n <= SLUG_SUFFIX_MAX_TRIES; n += 1) {
    const candidate = `${base}-${n}`;
    if (!(await slugTaken(db, table, candidate, 0))) return candidate;
  }
  throw conflict('No se pudo generar un slug único: indica uno manualmente');
}

/** En un PATCH que cambia el slug: 409 si lo usa OTRO registro. */
export async function assertSlugFree(
  db: D1Database,
  table: SlugTable,
  slug: string,
  excludeId: number,
): Promise<void> {
  if (await slugTaken(db, table, slug, excludeId)) throw conflict('Ya existe un registro con ese slug');
}
