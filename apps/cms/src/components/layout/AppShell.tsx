import { useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { BRAND } from '@fa/shared';
import { useSessionStore } from '../../store/sessionStore';
import { Sheet, SheetContent, SheetTitle } from '../ui/sheet';
import { BottomNav } from './BottomNav';
import { SidebarBody } from './Sidebar';
import { NAV_GROUPS, activeItem } from './navConfig';

/**
 * Shell de administración, mobile-first:
 *  · celular: barra superior con el nombre de la sección, barra inferior con los
 *    accesos del día y un drawer con todo el menú;
 *  · escritorio (lg): menú lateral fijo navy y contenido a la derecha.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const role = useSessionStore((s) => s.user?.role);
  const section = activeItem(NAV_GROUPS, pathname)?.label ?? BRAND.name;

  return (
    <div className="flex min-h-dvh tx-blanca">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r-2 border-dashed border-navy/30 bg-white p-4 shadow-[var(--sombra)] lg:block">
        <SidebarBody />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-14 items-center gap-2 border-b-2 border-dashed border-navy/40 bg-white px-3 shadow-[var(--sombra)] pt-[env(safe-area-inset-top)] lg:hidden">
          {role !== 'seller' && (
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Abrir menú"
              className="inline-flex size-11 items-center justify-center rounded-md text-navy hover:bg-muted"
            >
              <Menu className="size-6" aria-hidden="true" />
            </button>
          )}
          <img src="/logo.svg" alt="" width="240" height="110" className="h-8 w-auto" />
          <span className="title-cond truncate text-xl">{section}</span>
        </header>

        <main id="contenido" className="flex-1 overflow-x-hidden px-4 pb-28 pt-4 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>

      <BottomNav onOpenMenu={() => setMenuOpen(true)} />

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="border-navy/30 bg-white p-4 text-ink">
          <SheetTitle className="sr-only">Menú de navegación</SheetTitle>
          <SidebarBody onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
