import { Hono } from 'hono';
import {
  buildQuoteMessage,
  buildWhatsappUrl,
  createQuoteSchema,
  estimateQuote,
  generateQuoteCode,
  type CreateQuoteResponse,
} from '@fa/shared';
import type { AppEnv, Bindings } from '../env';
import { loadWhatsapp } from './whatsapp';
import { buildQuoteLineInputs } from '../lib/quote-lines';
import { parseBody } from '../lib/validate';
import { clientIp, rateLimit } from '../middleware/rate-limit';
import { conflict } from '../lib/http-error';

/** POST /public/quotes: la web manda ids y cantidades; la API recalcula, guarda y devuelve el mensaje listo. */
export const publicQuoteRoutes = new Hono<AppEnv>();

const CODE_ATTEMPTS = 5;

/** Primer origen de WEB_ORIGIN: base de los links de producto del mensaje. */
function siteUrl(env: Bindings): string | undefined {
  return env.WEB_ORIGIN?.split(',')[0]?.trim() || undefined;
}

/** Inserta con un código nuevo; si el UNIQUE de `code` choca, reintenta con otro. */
async function insertQuote(
  db: D1Database,
  values: { customerName: string; phone: string; note: string; itemsJson: string; totalCents: number; unpriced: boolean },
): Promise<string> {
  for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt += 1) {
    const code = generateQuoteCode();
    try {
      await db
        .prepare(
          `INSERT INTO quotes (code, customer_name, phone, note, items_json, estimated_total_cents, has_unpriced_lines)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(code, values.customerName, values.phone, values.note, values.itemsJson, values.totalCents, Number(values.unpriced))
        .run();
      return code;
    } catch (error) {
      if (!(error instanceof Error && error.message.includes('UNIQUE constraint failed'))) throw error;
    }
  }
  throw conflict('No se pudo generar el código de la cotización, intenta de nuevo');
}

// Rate limit por IP (limitador de eventos, con clave propia para no compartir contador con /public/events).
publicQuoteRoutes.post(
  '/',
  rateLimit((env) => env.QUOTES_LIMITER ?? env.EVENTS_LIMITER, (c) => `quote:${clientIp(c)}`),
  async (c) => {
    const body = await parseBody(c, createQuoteSchema);
    const quote = estimateQuote(await buildQuoteLineInputs(c.env.DB, body.lines));

    const code = await insertQuote(c.env.DB, {
      customerName: body.customerName,
      phone: body.phone,
      note: body.note,
      itemsJson: JSON.stringify(quote.lines),
      totalCents: quote.totalCents,
      unpriced: quote.hasUnpricedLines,
    });

    const config = await loadWhatsapp(c.env.DB);
    const message = buildQuoteMessage(
      { quote, customerName: body.customerName, code, note: body.note },
      { messageTemplate: config.message_template },
      { siteUrl: siteUrl(c.env) },
    );
    const response: CreateQuoteResponse = {
      code,
      quote,
      message,
      whatsappUrl: buildWhatsappUrl(config.phone_number, message),
    };
    return c.json(response, 201);
  },
);
