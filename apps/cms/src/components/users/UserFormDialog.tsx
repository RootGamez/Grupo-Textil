import { useState } from 'react';
import {
  PASSWORD_MAX,
  PASSWORD_MIN,
  ROLES,
  createUserSchema,
  updateUserSchema,
  type CreateUserInput,
  type Location,
  type Role,
  type UpdateUserInput,
  type User,
} from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { usersApi } from '../../lib/adminApi';
import { ROLE_LABELS } from '../../lib/roles';
import { fieldError, parseWith, type FieldErrors } from '../../lib/zodForm';
import { toastSuccess } from '../../store/toastStore';
import { FormDialog } from '../ui/FormDialog';
import { PasswordField, TextField } from '../ui/FormField';
import { Select } from '../ui/Select';

const ROLE_OPTIONS = ROLES.map((value) => ({ value, label: ROLE_LABELS[value] }));

interface UserFormDialogProps {
  /** `null` = alta de usuario nuevo. */
  user: User | null;
  open: boolean;
  locations: readonly Location[];
  onClose: () => void;
  onSaved: () => void;
}

/** Alta y edición de usuarios (solo owner). Un vendedor exige puesto; los demás pueden no tener. */
export function UserFormDialog({ user, open, locations, onClose, onSaved }: UserFormDialogProps) {
  // `key` en el padre reinicia el estado al cambiar de usuario o al reabrir.
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [role, setRole] = useState<Role>(user?.role ?? 'seller');
  const [locationId, setLocationId] = useState(user?.locationId ? String(user.locationId) : '');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});

  const { mutate, loading } = useMutation((payload: CreateUserInput | UpdateUserInput) =>
    user ? usersApi.update(user.id, payload as UpdateUserInput) : usersApi.create(payload as CreateUserInput),
  );

  const locationOptions = [
    { value: '', label: role === 'seller' ? 'Elige un puesto' : 'Sin puesto fijo' },
    ...locations.filter((l) => l.isActive || String(l.id) === locationId).map((l) => ({ value: String(l.id), label: l.name })),
  ];

  async function handleSubmit() {
    const locationValue = locationId === '' ? null : Number(locationId);
    const raw = user
      ? {
          name,
          role,
          locationId: locationValue,
          ...(password ? { password } : {}),
        }
      : { email, name, role, locationId: locationValue, password };
    const parsed = user ? parseWith(updateUserSchema, raw) : parseWith(createUserSchema, raw);
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    const result = await mutate(parsed.data);
    if (result !== undefined) {
      toastSuccess(user ? 'Usuario actualizado' : 'Usuario creado');
      onSaved();
      onClose();
    }
  }

  return (
    <FormDialog
      open={open}
      title={user ? 'Editar usuario' : 'Nuevo usuario'}
      description={user?.email}
      submitLabel={user ? 'Guardar cambios' : 'Crear usuario'}
      saving={loading}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <TextField
        id="user-name"
        label="Nombre y apellido"
        required
        autoComplete="off"
        value={name}
        error={fieldError(errors, 'name')}
        onChange={(e) => setName(e.target.value)}
      />
      {!user && (
        <TextField
          id="user-email"
          label="Email"
          type="email"
          inputMode="email"
          required
          autoComplete="off"
          value={email}
          error={fieldError(errors, 'email')}
          onChange={(e) => setEmail(e.target.value)}
        />
      )}
      <Select label="Rol" value={role} onValueChange={(next) => setRole(next as Role)} options={ROLE_OPTIONS} />
      <Select
        label="Puesto"
        required={role === 'seller'}
        value={locationId}
        onValueChange={setLocationId}
        options={locationOptions}
        error={fieldError(errors, 'locationId')}
        hint={role === 'seller' ? 'El vendedor solo ve y vende en su puesto.' : undefined}
      />
      <PasswordField
        id="user-password"
        label={user ? 'Contraseña nueva' : 'Contraseña'}
        autoComplete="new-password"
        required={!user}
        maxLength={PASSWORD_MAX}
        hint={user ? 'Déjala en blanco para no cambiarla.' : `Mínimo ${PASSWORD_MIN} caracteres.`}
        value={password}
        error={fieldError(errors, 'password')}
        onChange={(e) => setPassword(e.target.value)}
      />
    </FormDialog>
  );
}
