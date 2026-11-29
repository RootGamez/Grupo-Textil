import { useState, type ReactNode } from 'react';
import { Menu } from 'lucide-react';
import { BRAND } from '@fa/shared';
import { useSessionStore } from '../../store/sessionStore';
import { Sheet, SheetContent, SheetTitle } from '../ui/sheet';
import { SidebarBody } from './Sidebar';

/**
 * Layout del POS a pantalla completa: barra superior mínima con el botón de menú
 * (abre el mismo drawer de navegación: Pedidos, Caja, Hoy, Stock) y el contenido
 * ocupa el resto de la altura (`dvh`, para que la barra del navegador móvil no
 * lo corte). El scroll vive en `<main>`, no en la página.
 */
export function PosShell({ children }: { children: ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const userName = useSessionStore((s) => s.user?.name);
  const place = useSessionStore((s) => s.user?.location?.name);

  return (
    <div className="flex h-dvh touch-manipulation flex-col tx-blanca">
      <header className="flex min-h-14 shrink-0 items-center gap-3 border-b-2 border-dashed border-navy/40 bg-white px-3 pt-[env(safe-area-inset-top)] text-navy shadow-[var(--sombra)] sm:px-4">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Abrir menú"
          className="inline-flex size-11 items-center justify-center rounded-md text-navy hover:bg-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue"
        >
          <Menu className="size-6" aria-hidden="true" />
        </button>
        <img src="/logo.svg" alt="" width="240" height="110" className="h-8 w-auto shrink-0" />
        <span className="sr-only">{BRAND.name}</span>
        <span className="font-display text-lg font-extrabold uppercase tracking-wider text-navy">Punto de venta</span>
        <span className="flex-1" />
        {place && <span className="hidden truncate text-sm font-semibold text-blue-d sm:block">{place}</span>}
        {userName && <span className="hidden truncate text-sm text-muted-foreground md:block">{userName}</span>}
      </header>
      <main id="contenido" className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 sm:p-4">
        {children}
      </main>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="left" className="border-navy/30 bg-white p-4 text-ink">
          <SheetTitle className="sr-only">Menú de navegación</SheetTitle>
          <SidebarBody onNavigate={() => setMenuOpen(false)} />
        </SheetContent>
      </Sheet>
    </div>
  );
}
