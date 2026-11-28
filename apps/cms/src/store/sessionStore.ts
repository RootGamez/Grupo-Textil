import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { MeResponse } from '@fa/shared';

/**
 * Usuario de la sesión = `MeResponse` de `GET /auth/me`: `role` y, para el
 * vendedor, `location` (su puesto; `null` en owner/admin sin puesto fijo).
 */
export type SessionUser = MeResponse;

interface SessionState {
  token: string | null;
  user: SessionUser | null;
  setSession: (token: string, user: SessionUser) => void;
  /** Actualiza solo los datos del usuario (p. ej. tras refrescar `/auth/me`), sin tocar el token. */
  setUser: (user: SessionUser) => void;
  logout: () => void;
}

type LogoutHandler = () => void;
const logoutHandlers = new Set<LogoutHandler>();

/**
 * Registra una limpieza que debe correr al cerrar sesión (p. ej. vaciar el
 * ticket del POS para que no lo herede la próxima persona en el mismo equipo).
 * Devuelve la función para desregistrarla.
 */
export function onLogout(handler: LogoutHandler): () => void {
  logoutHandlers.add(handler);
  return () => logoutHandlers.delete(handler);
}

/** Claves de sessionStorage que pertenecen al usuario y no deben sobrevivir al cierre de sesión. */
const USER_SESSION_STORAGE_KEYS = ['fa-pos-cart'] as const;

function clearUserScopedStorage(): void {
  try {
    for (const key of USER_SESSION_STORAGE_KEYS) window.sessionStorage.removeItem(key);
  } catch {
    // sessionStorage no disponible (modo privado): no hay nada que limpiar.
  }
}

/**
 * Sesión del CMS persistida en localStorage. Solo se guarda el token + datos
 * básicos del usuario, nunca contraseñas.
 */
export const useSessionStore = create<SessionState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      setSession: (token, user) => set({ token, user }),
      setUser: (user) => set({ user }),
      logout: () => {
        clearUserScopedStorage();
        logoutHandlers.forEach((handler) => handler());
        set({ token: null, user: null });
      },
    }),
    { name: 'fa-cms-session' },
  ),
);
