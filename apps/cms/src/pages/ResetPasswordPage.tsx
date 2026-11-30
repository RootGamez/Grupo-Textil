import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import type { MessageResponse } from '@fa/shared';
import { PASSWORD_MAX, PASSWORD_MIN, passwordConfirmError, passwordError } from '@fa/shared';
import { api, ApiError } from '../lib/api';
import { useFieldErrors } from '../hooks/useFieldErrors';
import { PasswordField } from '../components/ui/FormField';
import { Button } from '../components/ui/Button';
import { AuthCard } from '../components/auth/AuthCard';

/**
 * Pública (sin sesión). El token viaja en el
 * fragment del link del email (`#token=...`), no en query string, para que
 * nunca llegue al servidor ni quede expuesto en un header Referer.
 */
function readTokenFromHash(): string | null {
  return new URLSearchParams(window.location.hash.replace(/^#/, '')).get('token');
}

export default function ResetPasswordPage() {
  const [token] = useState(readTokenFromHash);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const fields = useFieldErrors({
    newPassword: passwordError(newPassword),
    confirmPassword: passwordConfirmError(newPassword, confirmPassword),
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const messageRef = useRef<HTMLDivElement>(null);

  // Saca el token de la barra de direcciones apenas se captura en state: ya
  // cumplió su propósito (nunca llegó al servidor) y no tiene motivo para
  // seguir visible en el URL/historial del navegador.
  useEffect(() => {
    if (token) window.history.replaceState(null, '', window.location.pathname);
  }, [token]);

  // Mueve el foco al mensaje de "sin token" o "listo": en ambos casos el form
  // (o directamente todo el contenido inicial) no está en el DOM, así que sin
  // esto el foco cae a <body> y, en el caso "sin token", un alert presente ya
  // en el primer render no siempre se anuncia solo por su role.
  useEffect(() => {
    if (!token || done) messageRef.current?.focus();
  }, [token, done]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    if (!fields.validate()) return;
    setLoading(true);
    try {
      await api.post<MessageResponse>('/auth/reset-password', { token, newPassword });
      setDone(true);
    } catch (err) {
      // La API devuelve el mismo mensaje genérico para token inválido, vencido
      // o ya usado — se muestra tal cual, sin intentar distinguir el motivo.
      setError(err instanceof ApiError ? err.message : 'No se pudo actualizar la contraseña');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard titleId="reset-title">

        {!token ? (
          <div
            ref={messageRef}
            tabIndex={-1}
            role="alert"
            className="mt-6 flex flex-col gap-4 text-center outline-none"
          >
            <p className="text-sm text-destructive">
              Este link de recuperación es inválido. Pide uno nuevo para continuar.
            </p>
            <Link
              to="/forgot-password"
              className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-blue-d hover:underline"
            >
              Pedir un nuevo link
            </Link>
          </div>
        ) : done ? (
          <div
            ref={messageRef}
            tabIndex={-1}
            role="status"
            className="mt-6 flex flex-col gap-4 text-center outline-none"
          >
            <p className="text-sm text-text">Tu contraseña se actualizó correctamente.</p>
            <Link
              to="/login"
              className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-blue-d hover:underline"
            >
              Iniciar sesión
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate aria-labelledby="reset-title" className="mt-6">
            <p className="mb-4 text-center text-sm text-text-muted">Elige tu nueva contraseña.</p>
            <div className="flex flex-col gap-4">
              <PasswordField
                id="newPassword"
                label="Contraseña nueva"
                autoComplete="new-password"
                required
                maxLength={PASSWORD_MAX}
                hint={`Mínimo ${PASSWORD_MIN} caracteres. Puedes usar una frase larga.`}
                error={fields.error('newPassword')}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                onBlur={() => fields.touch('newPassword')}
              />
              <PasswordField
                id="confirmPassword"
                label="Repite la contraseña nueva"
                autoComplete="new-password"
                required
                maxLength={PASSWORD_MAX}
                error={fields.error('confirmPassword')}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                onBlur={() => fields.touch('confirmPassword')}
              />
            </div>

            {error && (
              <div role="alert" className="mt-4 flex flex-col gap-2">
                <p className="text-sm text-destructive">{error}</p>
                <Link
                  to="/forgot-password"
                  className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-blue-d hover:underline"
                >
                  Pedir un nuevo link
                </Link>
              </div>
            )}

            <Button type="submit" variant="success" loading={loading} className="mt-6 w-full">
              Actualizar contraseña
            </Button>
          </form>
        )}
    </AuthCard>
  );
}
