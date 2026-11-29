import { onLogout } from '../store/sessionStore';

/**
 * Caché en memoria para datos de referencia que casi no cambian (perfil, puestos,
 * métodos de pago, ajustes). Evita repetir las mismas peticiones en cada cambio de
 * vista. Se vacía entera ante cualquier escritura (POST/PATCH/PUT/DELETE, ver
 * lib/api.ts) y al cerrar sesión, así nunca muestra datos de otra persona ni
 * datos viejos después de guardar.
 */
interface Entry {
  expiresAt: number;
  promise: Promise<unknown>;
}

const entries = new Map<string, Entry>();

/** Devuelve la promesa en caché de `key` o ejecuta `fetcher`. Un fallo no se guarda. */
export function cached<T>(key: string, ttlMs: number, fetcher: () => Promise<T>): Promise<T> {
  const hit = entries.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.promise as Promise<T>;

  const promise = fetcher();
  entries.set(key, { expiresAt: Date.now() + ttlMs, promise });
  promise.catch(() => {
    if (entries.get(key)?.promise === promise) entries.delete(key);
  });
  return promise;
}

/** Vacía toda la caché. */
export function clearCache(): void {
  entries.clear();
}

onLogout(clearCache);
