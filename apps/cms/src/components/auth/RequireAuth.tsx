import { useEffect, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { MeResponse } from '@fa/shared';
import { api } from '../../lib/api';
import { useSessionStore } from '../../store/sessionStore';

/**
 * Exige sesión. Al montar refresca `/auth/me`: el rol o el puesto pueden haber
 * cambiado desde que se guardó la sesión (o ser una sesión vieja sin puesto).
 * Si el token ya no vale, `lib/api` cierra la sesión por su cuenta.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const token = useSessionStore((s) => s.token);
  const setUser = useSessionStore((s) => s.setUser);
  const location = useLocation();

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api
      .get<MeResponse>('/auth/me')
      .then((me) => {
        if (!cancelled && useSessionStore.getState().token === token) setUser(me);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [token, setUser]);

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}
