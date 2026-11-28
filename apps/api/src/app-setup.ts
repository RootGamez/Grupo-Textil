import type { Hono } from 'hono';
import { cors } from 'hono/cors';
import { secureHeaders } from 'hono/secure-headers';
import type { AppEnv, Bindings } from './env';
import { HttpError } from './lib/http-error';

/**
 * Orígenes configurados por CORS: WEB_ORIGIN/CMS_ORIGIN (vars de wrangler),
 * cada una con varios orígenes separados por coma (útil mientras conviven el
 * dominio *.pages.dev/*.workers.dev de prueba y el definitivo).
 */
function configuredOrigins(env: Bindings): string[] {
  return [env.WEB_ORIGIN, env.CMS_ORIGIN]
    .filter((value): value is string => Boolean(value))
    .flatMap((value) => value.split(','))
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

/**
 * Cualquier puerto de loopback sobre http. Next y Vite no siempre levantan en
 * su puerto por defecto (si :3000 está tomado, Next salta a :3001), así que
 * fijar la lista de puertos rompía el desarrollo local con un error de CORS.
 */
const LOCALHOST_ORIGIN = /^http:\/\/(?:localhost|127\.0\.0\.1):\d{1,5}$/;

/**
 * Solo en `development` se abre el loopback. En producción manda la lista
 * exacta de WEB_ORIGIN/CMS_ORIGIN: aceptar `localhost` en prod dejaría que
 * cualquier página servida localmente llamara a la API real.
 */
function isAllowedOrigin(origin: string, env: Bindings): boolean {
  if (env.ENVIRONMENT === 'development' && LOCALHOST_ORIGIN.test(origin)) return true;
  return configuredOrigins(env).includes(origin);
}

/**
 * Guard de configuración, headers de seguridad y CORS. En producción, si faltan
 * JWT_SECRET, los orígenes CORS o los limitadores, es preferible fallar explícito
 * con 500 que operar mal configurado.
 */
export function configureApp(app: Hono<AppEnv>): void {
  app.use('*', async (c, next) => {
    if (c.env.ENVIRONMENT === 'production') {
      if (!c.env.JWT_SECRET) {
        return c.json({ error: 'Configuración inválida: falta JWT_SECRET' }, 500);
      }
      if (configuredOrigins(c.env).length === 0) {
        return c.json({ error: 'Configuración inválida: faltan WEB_ORIGIN/CMS_ORIGIN' }, 500);
      }
      if (!c.env.LOGIN_LIMITER || !c.env.EVENTS_LIMITER) {
        return c.json({ error: 'Configuración inválida: faltan LOGIN_LIMITER/EVENTS_LIMITER' }, 500);
      }
    }
    await next();
  });

  // Headers de seguridad en todas las respuestas del API (nosniff, no-frame, etc.).
  app.use('*', secureHeaders({ crossOriginResourcePolicy: false }));

  app.use('*', (c, next) =>
    cors({
      origin: (origin) => (isAllowedOrigin(origin, c.env) ? origin : null),
      allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization'],
    })(c, next),
  );
}

/** 404 y manejo de errores con el sobre JSON `{ error }` de toda la API. */
export function configureErrors(app: Hono<AppEnv>): void {
  app.notFound((c) => c.json({ error: 'Ruta no encontrada' }, 404));

  app.onError((err, c) => {
    if (err instanceof HttpError) {
      return c.json({ error: err.message }, err.status);
    }
    // Backstop para violaciones de constraint de D1 (carreras TOCTOU en slug/email,
    // FK inválida): traducir a 4xx en vez de un 500 genérico.
    const message = err instanceof Error ? err.message : '';
    if (message.includes('UNIQUE constraint failed')) {
      return c.json({ error: 'Ya existe un registro con esos datos' }, 409);
    }
    if (message.includes('constraint failed')) {
      return c.json({ error: 'Datos inválidos o referencia inexistente' }, 400);
    }
    console.error(err);
    return c.json({ error: 'Error interno del servidor' }, 500);
  });
}
