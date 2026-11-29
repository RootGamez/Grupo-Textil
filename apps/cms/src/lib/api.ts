/**
 * Cliente HTTP del CMS. Contrato ESTABLE (otros módulos construyen encima):
 *
 *   request<T>(path: string, init?: RequestInit): Promise<T>
 *     · `path` va SIN el prefijo `/api` y con `/` inicial: `request('/sales?locationId=1')`.
 *     · Agrega `Authorization: Bearer <token>` del store de sesión y, si el body no es
 *       `FormData`, `Content-Type: application/json`. `init.headers` pisa los anteriores.
 *     · `init.body` debe llegar ya serializado (string o FormData). Para JSON usa `api.*`.
 *     · Si la respuesta no es 2xx lanza `ApiError(status, message)` con el `error` del cuerpo.
 *     · 204 → `undefined`. Un 401 (salvo credenciales de login / contraseña actual) cierra sesión.
 *
 *   api.get / post / put / patch / delete   → atajos de `request` que serializan el body a JSON
 *     (`post` acepta `FormData` tal cual, para subir archivos).
 *   buildQuery({ a: 1, b: undefined })      → '?a=1' ('' si no queda ningún parámetro)
 *   ApiError                                 → `status` HTTP + `message` en español
 *   unwrapList(res)                          → acepta `T[]` o `PaginatedResult<T>` y devuelve `T[]`
 *   fetchAllPages(path, params)              → recorre `?page=` (pageSize 100) de un listado paginado y junta los `items`
 *   DeactivatedResponse                      → cuerpo 200 de un DELETE con historial (`{ deactivated: true }`); sin historial es 204
 */
import { WRONG_CURRENT_PASSWORD_MESSAGE, type PaginatedResult } from '@fa/shared';
import { API_BASE_URL } from './env';
import { useSessionStore } from '../store/sessionStore';
import { clearCache } from './cache';

/** DELETE de algo con historial: la API lo desactiva y responde 200 con esto (si lo borra de verdad responde 204). */
export interface DeactivatedResponse {
  deactivated: true;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = useSessionStore.getState().token;
  // Cualquier escritura invalida los datos de referencia en caché (lib/cache.ts).
  const method = (init?.method ?? 'GET').toUpperCase();
  if (method !== 'GET') clearCache();

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}/api${path}`, {
      ...init,
      headers: {
        ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new ApiError(0, 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.');
  }

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    const message = body.error ?? `Error ${res.status}`;
    // `/auth/login` no necesita sesión; `/auth/change-password` devuelve 401 tanto por "contraseña
    // actual incorrecta" (credenciales de ESE request) como por una sesión muerta: solo la primera
    // no debe cerrar la sesión. Y solo si el token guardado sigue siendo el que viajó en este request
    // (una petición lenta con el token viejo no debe cerrar la sesión nueva tras cambiar la contraseña).
    const isCredentialsError =
      path === '/auth/login' || (path === '/auth/change-password' && message === WRONG_CURRENT_PASSWORD_MESSAGE);
    if (res.status === 401 && !isCredentialsError && useSessionStore.getState().token === token) {
      useSessionStore.getState().logout();
    }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

const json = (body: unknown): string | undefined => (body !== undefined ? JSON.stringify(body) : undefined);

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body instanceof FormData ? body : json(body) }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body: json(body) }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body: json(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

/** Arma el query string omitiendo valores `undefined`, `null` y vacíos. */
export function buildQuery(params: Record<string, string | number | boolean | null | undefined>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    query.set(key, String(value));
  }
  const text = query.toString();
  return text ? `?${text}` : '';
}

/** Las listas del CMS pueden llegar como arreglo o como `PaginatedResult`: normaliza a arreglo. */
export function unwrapList<T>(response: T[] | PaginatedResult<T>): T[] {
  return Array.isArray(response) ? response : response.items;
}

const PAGE_SIZE = 100;
const MAX_PAGES = 20;

/** Junta todas las páginas de un listado paginado (tope de seguridad: 20 páginas de 100). */
export async function fetchAllPages<T>(
  path: string,
  params: Record<string, string | number | boolean | null | undefined> = {},
): Promise<T[]> {
  const items: T[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await api.get<PaginatedResult<T>>(`${path}${buildQuery({ ...params, page, pageSize: PAGE_SIZE })}`);
    items.push(...result.items);
    if (items.length >= result.total || result.items.length === 0) break;
  }
  return items;
}
