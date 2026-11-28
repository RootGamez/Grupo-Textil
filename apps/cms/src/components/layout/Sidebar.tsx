import { NavLink } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { BRAND } from '@fa/shared';
import { useSessionStore } from '../../store/sessionStore';
import { ROLE_LABELS } from '../../lib/roles';
import { cn } from '../../lib/utils';
import { NAV_GROUPS, filterNavGroups, type NavItem } from './navConfig';

interface NavItemLinkProps {
  item: NavItem;
  onNavigate?: () => void;
}

/** Enlace de navegación sobre fondo navy: objetivo táctil de 48 px, ítem activo en cinta amarilla. */
function NavItemLink({ item, onNavigate }: NavItemLinkProps) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex min-h-12 items-center gap-3 rounded-md px-3 py-2 text-base font-semibold outline-none transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-tape',
          isActive ? 'bg-tape text-deep' : 'text-white/85 hover:bg-white/10 hover:text-white',
        )
      }
    >
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      <span>{item.label}</span>
    </NavLink>
  );
}

interface SidebarBodyProps {
  /** Se llama al navegar (para cerrar el drawer en el celular). */
  onNavigate?: () => void;
}

/**
 * Contenido del menú lateral: lo usan el aside fijo de escritorio y el drawer del
 * celular. Los grupos visibles dependen del rol (ver `navConfig`).
 */
export function SidebarBody({ onNavigate }: SidebarBodyProps) {
  const user = useSessionStore((s) => s.user);
  const logout = useSessionStore((s) => s.logout);
  const groups = filterNavGroups(NAV_GROUPS, user?.role);
  const place = user?.location?.name;

  return (
    <div className="on-dark flex h-full flex-col">
      <div className="mb-4 flex items-center gap-3">
        <img src="/logo.svg" alt="" width="240" height="110" className="h-11 w-auto shrink-0" />
        <span className="sr-only">{BRAND.name}</span>
      </div>

      <nav aria-label="Navegación principal" className="-mr-2 flex-1 overflow-y-auto pr-2">
        {groups.map((group) => (
          <div key={group.id} className="mb-3">
            {group.items.length > 1 && (
              <p className="mb-1 px-3 font-display text-sm font-bold uppercase tracking-widest text-tape">
                {group.label}
              </p>
            )}
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => (
                <li key={item.to}>
                  <NavItemLink item={item} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-2 border-t border-dashed border-white/30 pt-3">
        <p className="truncate px-3 text-sm font-semibold text-white">{user?.name}</p>
        <p className="truncate px-3 text-xs text-white/70">
          {user ? ROLE_LABELS[user.role] : ''}
          {place ? ` · ${place}` : ''}
        </p>
        <button
          type="button"
          onClick={logout}
          className="mt-1 flex min-h-12 w-full items-center gap-2 rounded-md px-3 text-base font-semibold text-white/85 outline-none transition-colors hover:bg-white/10 hover:text-tape focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-tape"
        >
          <LogOut className="size-5 shrink-0" aria-hidden="true" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}
