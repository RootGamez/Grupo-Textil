import { NavLink } from 'react-router-dom';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, LogOut } from 'lucide-react';
import { BRAND } from '@fa/shared';
import { useSessionStore } from '../../store/sessionStore';
import { ROLE_LABELS } from '../../lib/roles';
import { cn } from '../../lib/utils';
import { NAV_GROUPS, filterNavGroups, type NavGroup, type NavItem } from './navConfig';

const ROW_CLASS =
  'flex min-h-12 items-center gap-3 rounded-md px-3 py-2 text-base font-semibold outline-none transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue';

interface NavItemLinkProps {
  item: NavItem;
  onNavigate?: () => void;
}

/** Enlace de navegación sobre tela blanca: objetivo táctil de 48 px, ítem activo en pastilla navy. */
function NavItemLink({ item, onNavigate }: NavItemLinkProps) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          ROW_CLASS,
          isActive ? 'bg-navy text-white' : 'text-navy hover:bg-tape/60',
        )
      }
    >
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      <span>{item.label}</span>
    </NavLink>
  );
}

/** Fila de un grupo: al tocarla el menú pasa a mostrar solo las vistas de ese grupo. */
function GroupButton({ group, onOpen }: { group: NavGroup; onOpen: () => void }) {
  const Icon = group.icon;
  return (
    <button type="button" onClick={onOpen} className={cn(ROW_CLASS, 'w-full text-navy hover:bg-tape/60')}>
      {Icon && <Icon className="size-5 shrink-0" aria-hidden="true" />}
      <span className="flex-1 text-left">{group.label}</span>
      <ChevronRight className="size-5 shrink-0 text-blue-d" aria-hidden="true" />
    </button>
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
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const openGroup = groups.find((group) => group.id === openGroupId) ?? null;

  return (
    <div className="flex h-full flex-col">
      <div className="mb-4 flex items-center gap-3">
        <img src="/logo.svg" alt="" width="240" height="110" className="h-11 w-auto shrink-0" />
        <span className="sr-only">{BRAND.name}</span>
      </div>

      <nav aria-label="Navegación principal" className="-mr-2 flex-1 overflow-y-auto pr-2">
        {openGroup ? (
          <div>
            <button
              type="button"
              onClick={() => setOpenGroupId(null)}
              className={cn(ROW_CLASS, 'mb-1 w-full text-blue-d hover:bg-tape/60')}
            >
              <ChevronLeft className="size-5 shrink-0" aria-hidden="true" />
              <span>Volver</span>
            </button>
            <p className="mb-1 px-3 font-display text-sm font-bold uppercase tracking-widest text-blue-d">
              {openGroup.label}
            </p>
            <ul className="flex flex-col gap-0.5">
              {openGroup.items.map((item) => (
                <li key={item.to}>
                  <NavItemLink item={item} onNavigate={onNavigate} />
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {groups.map((group) => (
              <li key={group.id}>
                {group.items.length === 1 && group.items[0] ? (
                  <NavItemLink item={group.items[0]} onNavigate={onNavigate} />
                ) : (
                  <GroupButton group={group} onOpen={() => setOpenGroupId(group.id)} />
                )}
              </li>
            ))}
          </ul>
        )}
      </nav>

      <div className="mt-2 border-t-2 border-dashed border-navy/30 pt-3">
        <p className="truncate px-3 text-sm font-semibold text-ink">{user?.name}</p>
        <p className="truncate px-3 text-xs text-muted-foreground">
          {user ? ROLE_LABELS[user.role] : ''}
          {place ? ` · ${place}` : ''}
        </p>
        <button
          type="button"
          onClick={logout}
          className="mt-1 flex min-h-12 w-full items-center gap-2 rounded-md px-3 text-base font-semibold text-navy outline-none transition-colors hover:bg-tape/60 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue"
        >
          <LogOut className="size-5 shrink-0" aria-hidden="true" />
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}
