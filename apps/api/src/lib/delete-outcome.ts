import type { Context } from 'hono';
import type { AppEnv } from '../env';

/**
 * Resultado de un DELETE sobre algo que puede tener historial. Sin historial se
 * borra de verdad (204). Con historial NO se borra: se desactiva (is_active = 0)
 * y se responde 200 `{ deactivated: true }`, para que el CMS lo muestre como "archivado".
 */
export interface DeactivatedResponse {
  deactivated: true;
}

export const deleted = (c: Context<AppEnv>): Response => c.body(null, 204);
export const deactivated = (c: Context<AppEnv>): Response =>
  c.json<DeactivatedResponse>({ deactivated: true }, 200);
