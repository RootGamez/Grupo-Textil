import { NavLink } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { useSessionStore } from '../../store/sessionStore';
import { cn } from '../../lib/utils';
import { NAV_GROUPS, bottomNavItems } from './navConfig';

interface BottomNavProps {
  /** Abre el menú completo (solo owner/admin: el vendedor ya tiene todo en la barra). */
  onOpenMenu: () => void;
}

const ITEM_CLASS =
  'flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-xs font-semibold outline-none transition-colors focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-blue';

/** Barra inferior del celular: los accesos del día a día a un toque (>= 56 px de alto). */
export function BottomNav({ onOpenMenu }: BottomNavProps) {
  const role = useSessionStore((s) => s.user?.role);
  const items = bottomNavItems(NAV_GROUPS, role);
  if (items.length === 0) return null;

  return (
    <nav
      aria-label="Accesos rápidos"
      className="fixed inset-x-0 bottom-0 z-40 flex border-t-2 border-dashed border-navy/40 bg-white shadow-[0_-1px_2px_rgba(15,23,32,0.06)] pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(ITEM_CLASS, isActive ? 'bg-navy text-white' : 'text-navy hover:bg-muted')
            }
          >
            <Icon className="size-6" aria-hidden="true" />
            {item.shortLabel ?? item.label}
          </NavLink>
        );
      })}
      {role !== 'seller' && (
        <button type="button" onClick={onOpenMenu} className={cn(ITEM_CLASS, 'text-navy hover:bg-muted')}>
          <Menu className="size-6" aria-hidden="true" />
          Más
        </button>
      )}
    </nav>
  );
}
