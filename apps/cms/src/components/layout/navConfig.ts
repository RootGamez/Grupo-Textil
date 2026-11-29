import type { ComponentType } from 'react';
import {
  BarChart3,
  Boxes,
  Calculator,
  CircleUser,
  ClipboardList,
  Coins,
  History,
  Inbox,
  LayoutDashboard,
  MapPin,
  MessageCircle,
  BadgePercent,
  Receipt,
  Scissors,
  Shirt,
  ShoppingCart,
  Palette,
  Tags,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react';
import type { Role } from '@fa/shared';
import { ADMIN_ONLY, ALL_ROLES, OWNER_ONLY } from '../../lib/roles';

type NavIcon = ComponentType<{ className?: string }>;

export interface NavItem {
  to: string;
  label: string;
  /** Etiqueta corta para la barra inferior del celular. */
  shortLabel?: string;
  icon: NavIcon;
  /** `true` para rutas raíz (`/`) que prefijan a otras. */
  end?: boolean;
  /** Roles que ven el ítem. */
  roles: readonly Role[];
}

export interface NavGroup {
  id: string;
  label: string;
  /** Icono de la fila del grupo en el menú lateral. */
  icon?: NavIcon;
  items: readonly NavItem[];
}

/**
 * Navegación del CMS. El vendedor solo ve POS, Pedidos, Caja, Ingresos de
 * hoy, Stock de su puesto y su perfil; owner y admin ven todo (Usuarios solo
 * el owner). Las rutas de las pantallas de operación son fijas (DOMAIN.md).
 */
export const NAV_GROUPS: readonly NavGroup[] = [
  {
    id: 'inicio',
    icon: LayoutDashboard,
    label: 'Inicio',
    items: [{ to: '/', label: 'Inicio', icon: LayoutDashboard, end: true, roles: ADMIN_ONLY }],
  },
  {
    id: 'vender',
    icon: ShoppingCart,
    label: 'Vender',
    items: [
      { to: '/pos', label: 'Punto de venta', shortLabel: 'Vender', icon: ShoppingCart, roles: ALL_ROLES },
      { to: '/pedidos', label: 'Pedidos', icon: ClipboardList, roles: ALL_ROLES },
      { to: '/caja', label: 'Caja', icon: Calculator, roles: ALL_ROLES },
      { to: '/hoy', label: 'Ingresos de hoy', shortLabel: 'Hoy', icon: Coins, roles: ALL_ROLES },
      { to: '/ventas', label: 'Historial de ventas', icon: History, roles: ADMIN_ONLY },
    ],
  },
  {
    id: 'stock',
    icon: Boxes,
    label: 'Stock',
    items: [{ to: '/inventario', label: 'Inventario', shortLabel: 'Stock', icon: Boxes, roles: ALL_ROLES }],
  },
  {
    id: 'catalogo',
    icon: Shirt,
    label: 'Catálogo',
    items: [
      { to: '/catalogo/productos', label: 'Productos', icon: Shirt, roles: ADMIN_ONLY },
      { to: '/catalogo/servicios', label: 'Servicios', icon: Scissors, roles: ADMIN_ONLY },
      { to: '/catalogo/categorias', label: 'Categorías', icon: Tags, roles: ADMIN_ONLY },
      { to: '/catalogo/telas', label: 'Telas', icon: Palette, roles: ADMIN_ONLY },
    ],
  },
  {
    id: 'clientes',
    icon: Users,
    label: 'Clientes',
    items: [
      { to: '/clientes', label: 'Clientes', icon: Users, roles: ADMIN_ONLY },
      { to: '/web/cotizaciones', label: 'Cotizaciones web', icon: Inbox, roles: ADMIN_ONLY },
    ],
  },
  {
    id: 'finanzas',
    icon: Wallet,
    label: 'Finanzas',
    items: [
      { to: '/gastos', label: 'Gastos', icon: Receipt, end: true, roles: ADMIN_ONLY },
      { to: '/gastos/categorias', label: 'Categorías de gastos', icon: Wallet, roles: ADMIN_ONLY },
      { to: '/reportes', label: 'Reportes', icon: BarChart3, roles: ADMIN_ONLY },
    ],
  },
  {
    id: 'ajustes',
    icon: UserCog,
    label: 'Ajustes',
    items: [
      { to: '/web/whatsapp', label: 'WhatsApp', icon: MessageCircle, roles: ADMIN_ONLY },
      { to: '/ajustes/puestos', label: 'Puestos', icon: MapPin, roles: ADMIN_ONLY },
      { to: '/ajustes/negocio', label: 'Negocio', icon: BadgePercent, roles: OWNER_ONLY },
      { to: '/ajustes/usuarios', label: 'Usuarios', icon: UserCog, roles: OWNER_ONLY },
      { to: '/ajustes/perfil', label: 'Mi perfil', icon: CircleUser, roles: ALL_ROLES },
    ],
  },
];

/** Accesos de la barra inferior del celular (máximo 5). El resto vive en el menú. */
const BOTTOM_NAV_PATHS: Record<Role, readonly string[]> = {
  seller: ['/pos', '/pedidos', '/caja', '/hoy', '/inventario'],
  admin: ['/', '/pos', '/pedidos', '/inventario'],
  owner: ['/', '/pos', '/pedidos', '/inventario'],
};

function canSee(item: NavItem, role: Role | undefined): boolean {
  return role !== undefined && item.roles.includes(role);
}

/** Grupos con solo los ítems visibles para `role`; omite los grupos vacíos. No muta la config. */
export function filterNavGroups(groups: readonly NavGroup[], role: Role | undefined): NavGroup[] {
  return groups
    .map((group) => ({ ...group, items: group.items.filter((item) => canSee(item, role)) }))
    .filter((group) => group.items.length > 0);
}

/** Ítems de la barra inferior para `role`, en el orden definido. */
export function bottomNavItems(groups: readonly NavGroup[], role: Role | undefined): NavItem[] {
  if (!role) return [];
  const visible = filterNavGroups(groups, role).flatMap((group) => group.items);
  return BOTTOM_NAV_PATHS[role].flatMap((path) => visible.filter((item) => item.to === path));
}

/** `true` si `pathname` corresponde al ítem (respeta `end`). */
export function isItemActive(item: NavItem, pathname: string): boolean {
  return item.end ? pathname === item.to : pathname === item.to || pathname.startsWith(`${item.to}/`);
}

/**
 * Ítem activo para `pathname`: gana la coincidencia más específica
 * (`/gastos/categorias` antes que `/gastos`).
 */
export function activeItem(groups: readonly NavGroup[], pathname: string): NavItem | null {
  let best: NavItem | null = null;
  for (const item of groups.flatMap((group) => group.items)) {
    if (isItemActive(item, pathname) && (!best || item.to.length > best.to.length)) best = item;
  }
  return best;
}
