import { useState } from 'react';
import { ApiError } from '../lib/api';
import { toastError } from '../store/toastStore';

/** Wrapper de mutaciones (POST/PATCH/PUT/DELETE) con estado de loading y manejo de error uniforme. */
export function useMutation<Args extends unknown[], T>(fn: (...args: Args) => Promise<T>) {
  const [loading, setLoading] = useState(false);

  async function mutate(...args: Args): Promise<T | undefined> {
    setLoading(true);
    try {
      return await fn(...args);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Ocurrió un error inesperado';
      toastError(message);
      return undefined;
    } finally {
      setLoading(false);
    }
  }

  return { mutate, loading };
}

export type ActionResult<T> = { ok: true; data: T } | { ok: false };

/**
 * Como `useMutation`, pero distingue "salió bien sin cuerpo" (204 → `undefined`) de "falló":
 * `run()` devuelve `{ ok: true, data }` o `{ ok: false }` (el error ya se mostró en un toast).
 * Úsalo con los DELETE.
 */
export function useAction<Args extends unknown[], T>(fn: (...args: Args) => Promise<T>) {
  const { mutate, loading } = useMutation(async (...args: Args): Promise<{ data: T }> => ({ data: await fn(...args) }));

  async function run(...args: Args): Promise<ActionResult<T>> {
    const result = await mutate(...args);
    return result === undefined ? { ok: false } : { ok: true, data: result.data };
  }

  return { run, loading };
}
