import { useState } from 'react';
import { Pencil, Power, Trash2, UserPlus } from 'lucide-react';
import type { User } from '@fa/shared';
import { useLocations, useUsers } from '../hooks/useCmsData';
import { useAction, useMutation } from '../hooks/useMutation';
import { usersApi } from '../lib/adminApi';
import { formatDateTime } from '../lib/format';
import { ROLE_LABELS } from '../lib/roles';
import { useSessionStore } from '../store/sessionStore';
import { toastSuccess } from '../store/toastStore';
import { UserFormDialog } from '../components/users/UserFormDialog';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/card';
import { useConfirm } from '../components/ui/ConfirmDialog';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { PageHeader } from '../components/ui/PageHeader';
import { TableSkeleton } from '../components/ui/Skeleton';
import { SwitchField } from '../components/ui/Switch';

/** Solo owner: cuentas del panel, su rol y el puesto del vendedor. */
export default function UsersPage() {
  const { data: users, loading, error, refetch } = useUsers();
  const { data: locations = [] } = useLocations();
  const currentUserId = useSessionStore((s) => s.user?.id);
  const confirm = useConfirm();

  const [editing, setEditing] = useState<User | null>(null);
  const [creating, setCreating] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  const { mutate: setActive } = useMutation((id: number, isActive: boolean) => usersApi.update(id, { isActive }));
  const { run: remove } = useAction((id: number) => usersApi.remove(id));

  const locationName = (id: number | null) => locations.find((l) => l.id === id)?.name ?? null;
  const inactiveCount = users?.filter((u) => !u.isActive).length ?? 0;
  const visibleUsers = users?.filter((u) => showInactive || u.isActive) ?? [];

  async function handleDelete(user: User) {
    const ok = await confirm({
      title: `¿Eliminar a ${user.name}?`,
      description:
        'Si nunca operó (ventas, pedidos, caja, inventario o gastos) se borra por completo y el correo queda libre. Si ya tiene historial, solo se desactiva para conservar la auditoría.',
      confirmLabel: 'Eliminar',
    });
    if (!ok) return;
    const result = await remove(user.id);
    if (!result.ok) return;
    toastSuccess(result.data?.deactivated ? 'Tenía historial: quedó desactivado' : 'Usuario eliminado');
    refetch();
  }

  async function toggleActive(user: User) {
    if (user.isActive) {
      const ok = await confirm({
        title: `¿Desactivar a ${user.name}?`,
        description: 'No podrá ingresar y su sesión actual se cerrará. Su historial se conserva.',
        confirmLabel: 'Desactivar',
      });
      if (!ok) return;
    }
    const result = await setActive(user.id, !user.isActive);
    if (result !== undefined) {
      toastSuccess(user.isActive ? 'Usuario desactivado' : 'Usuario activado');
      refetch();
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Usuarios"
        description="Quién entra al panel, con qué rol y en qué puesto vende."
        actions={
          <Button variant="success" onClick={() => setCreating(true)}>
            <UserPlus aria-hidden="true" />
            Nuevo usuario
          </Button>
        }
      />

      {loading && <TableSkeleton />}
      {error && <ErrorState message={error} onRetry={refetch} />}
      {users && users.length === 0 && <EmptyState title="Todavía no hay usuarios" />}
      {inactiveCount > 0 && (
        <SwitchField
          variant="inline"
          label={`Mostrar desactivados (${inactiveCount})`}
          checked={showInactive}
          onCheckedChange={setShowInactive}
        />
      )}
      {users && (
        <ul className="flex flex-col gap-2">
          {visibleUsers.map((user) => {
            const isSelf = user.id === currentUserId;
            const place = locationName(user.locationId);
            return (
              <li key={user.id}>
                <Card className="flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-ink">
                      {user.name} {isSelf && <span className="text-sm font-normal text-text-muted">(tú)</span>}
                    </p>
                    <p className="truncate text-sm text-text-muted">{user.email}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <Badge variant={user.role === 'owner' ? 'primary' : user.role === 'admin' ? 'info' : 'accent'}>
                        {ROLE_LABELS[user.role]}
                      </Badge>
                      {place && <Badge variant="outline">{place}</Badge>}
                      {!user.isActive && <Badge variant="danger">Desactivado</Badge>}
                      <span className="text-xs text-text-muted">
                        {user.lastLoginAt ? `Último acceso ${formatDateTime(user.lastLoginAt)}` : 'Nunca ingresó'}
                      </span>
                    </div>
                  </div>
                  {/* La autoedición va por "Mi perfil": cambiar la propia contraseña o el rol invalida el token en uso. */}
                  {!isSelf && (
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => setEditing(user)} aria-label={`Editar ${user.name}`}>
                        <Pencil aria-hidden="true" />
                        Editar
                      </Button>
                      <Button
                        variant={user.isActive ? 'warning-outline' : 'success-outline'}
                        size="sm"
                        onClick={() => void toggleActive(user)}
                        aria-label={`${user.isActive ? 'Desactivar' : 'Activar'} a ${user.name}`}
                      >
                        <Power aria-hidden="true" />
                        {user.isActive ? 'Desactivar' : 'Activar'}
                      </Button>
                      <Button
                        variant="danger-outline"
                        size="icon"
                        onClick={() => void handleDelete(user)}
                        aria-label={`Eliminar a ${user.name}`}
                      >
                        <Trash2 aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {(creating || editing) && (
        <UserFormDialog
          key={editing?.id ?? 'new'}
          user={editing}
          open
          locations={locations}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={refetch}
        />
      )}
    </div>
  );
}
