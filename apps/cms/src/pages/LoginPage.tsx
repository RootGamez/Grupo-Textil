import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import type { LoginResponse, MeResponse } from '@fa/shared';
import { api, ApiError } from '../lib/api';
import { API_BASE_URL } from '../lib/env';
import { homePathForRole } from '../lib/roles';
import { useSessionStore } from '../store/sessionStore';
import { TextField } from '../components/ui/FormField';
import { Button } from '../components/ui/Button';
import { AuthCard } from '../components/auth/AuthCard';

export default function LoginPage() {
  const token = useSessionStore((s) => s.token);
  const role = useSessionStore((s) => s.user?.role);
  const setSession = useSessionStore((s) => s.setSession);
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (token) return <Navigate to={homePathForRole(role)} replace />;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { token: newToken } = await api.post<LoginResponse>('/auth/login', { email, password });

      // Fetch directo (no vía lib/api) porque todavía no guardamos el token en el store:
      // `lib/api` toma el token del store, que recién se setea cuando tenemos al usuario.
      const meRes = await fetch(`${API_BASE_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${newToken}` },
      });
      if (!meRes.ok) throw new ApiError(meRes.status, 'No se pudo obtener el usuario');
      const me = (await meRes.json()) as MeResponse;

      setSession(newToken, me);
      const from = (location.state as { from?: string } | null)?.from;
      // El vendedor no tiene inicio en "/": si venía de ahí lo mandamos al POS.
      navigate(from && from !== '/' && from !== '/login' ? from : homePathForRole(me.role), { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo iniciar sesión');
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthCard titleId="login-title">
      <form onSubmit={handleSubmit} aria-labelledby="login-title" className="mt-6 flex flex-col gap-4">
        <TextField
          label="Email"
          type="email"
          name="email"
          autoComplete="username"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <TextField
          label="Contraseña"
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" variant="success" loading={loading} size="lg" className="w-full">
          Ingresar
        </Button>

        <Link
          to="/forgot-password"
          className="flex min-h-11 items-center justify-center text-sm font-semibold text-blue-d hover:underline"
        >
          ¿Olvidaste tu contraseña?
        </Link>
      </form>
    </AuthCard>
  );
}
