import { isAdminRole, type Role } from '@fa/shared';

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Dueño',
  admin: 'Administrador',
  seller: 'Vendedor',
};

/** Pantalla de aterrizaje por rol: el vendedor entra al POS; owner/admin al inicio. */
export function homePathForRole(role: Role | undefined): string {
  return role === 'seller' ? '/pos' : '/';
}

export const ADMIN_ONLY: readonly Role[] = ['owner', 'admin'];
export const OWNER_ONLY: readonly Role[] = ['owner'];
export const ALL_ROLES: readonly Role[] = ['owner', 'admin', 'seller'];

export function canManageBusiness(role: Role | undefined): boolean {
  return role !== undefined && isAdminRole(role);
}
