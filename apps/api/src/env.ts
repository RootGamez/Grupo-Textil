import type { Role } from '@fa/shared';

/**
 * Binding nativo de Rate Limiting de Cloudflare Workers.
 * El tipo aún no viene en @cloudflare/workers-types, se declara aquí.
 * Ver: https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
 */
export interface RateLimit {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

/** Bindings de Cloudflare declarados en wrangler.toml */
export interface Bindings {
  DB: D1Database;
  MEDIA: R2Bucket;
  JWT_SECRET: string;
  ENVIRONMENT: string;
  /** Orígenes permitidos por CORS en producción (el de apps/web y el de apps/cms). */
  WEB_ORIGIN?: string;
  CMS_ORIGIN?: string;
  /**
   * Limitadores de tasa opcionales. Si el binding no está configurado
   * (p. ej. en dev local sin la config), el middleware degrada a no-op.
   */
  LOGIN_LIMITER?: RateLimit;
  EVENTS_LIMITER?: RateLimit;
  /** Opcional: límite propio de POST /public/quotes (si falta, usa EVENTS_LIMITER con otra clave). */
  QUOTES_LIMITER?: RateLimit;
  /**
   * Emails transaccionales (opcional), ver `lib/mailer.ts`. Son secrets
   * (`wrangler secret put`). Sin ellos el mailer es no-op (no se envía nada).
   */
  MAIL_LAMBDA_URL?: string;
  MAIL_LAMBDA_SECRET?: string;
}

/** Identidad firmada en el JWT (lo mínimo; el resto se relee de la DB en cada request). */
export interface JwtUser {
  id: number;
  email: string;
  role: Role;
}

/**
 * Usuario autenticado en el contexto, adjuntado por el middleware de auth.
 * `locationId` sale de la fila de users
 * (fuente de verdad, no del token): un seller solo opera en ese puesto.
 */
export interface AuthUser extends JwtUser {
  locationId: number | null;
}

export interface Variables {
  user: AuthUser;
}

export type AppEnv = { Bindings: Bindings; Variables: Variables };
