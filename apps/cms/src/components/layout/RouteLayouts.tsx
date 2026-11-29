import { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import type { Role } from '@fa/shared';
import { RequireAuth } from '../auth/RequireAuth';
import { RequireRole } from '../auth/RequireRole';
import { AppShell } from './AppShell';
import { PageFallback } from './PageFallback';
import { PosShell } from './PosShell';

/*
 * El Suspense va DENTRO del shell: mientras se descarga una página solo el área de
 * contenido muestra el esqueleto; menú, barra inferior y encabezado no se desmontan.
 */

/** Layout de ruta: autenticación + shell con sidebar. Se mantiene montado al navegar. */
export function ShellLayout() {
  return (
    <RequireAuth>
      <AppShell>
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </AppShell>
    </RequireAuth>
  );
}

/** Layout de ruta: autenticación + POS a pantalla completa (sin sidebar). */
export function PosLayout() {
  return (
    <RequireAuth>
      <PosShell>
        <Suspense fallback={<PageFallback />}>
          <Outlet />
        </Suspense>
      </PosShell>
    </RequireAuth>
  );
}

/** Layout de ruta anidado: restringe las rutas hijas a los roles indicados. */
export function RoleLayout({ roles }: { roles: readonly Role[] }) {
  return (
    <RequireRole roles={roles}>
      <Outlet />
    </RequireRole>
  );
}
