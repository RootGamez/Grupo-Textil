import { Hono } from 'hono';
import type { AppEnv } from '../src/env';
import { configureApp, configureErrors } from '../src/app-setup';
import { mountCoreRoutes } from '../src/routes/core';

/**
 * App de prueba SOLO con las rutas de personas, catálogo, web, POS e inventario
 * (las de operación tienen su propio test/ops/app.ts). Usa el mismo
 * configureApp/configureErrors que src/index.ts.
 */
export const coreApp = new Hono<AppEnv>().basePath('/api');
configureApp(coreApp);
mountCoreRoutes(coreApp);
configureErrors(coreApp);
