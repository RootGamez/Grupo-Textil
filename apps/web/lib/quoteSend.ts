/**
 * Envío de la cotización. Primero se intenta guardarla en la API (que recalcula
 * precios y devuelve el mensaje + el link de WhatsApp). Si la API no responde,
 * se arma el mismo mensaje localmente para que el cliente nunca se quede sin
 * poder escribir. Sin imports de React ni del alias `@/` para poder probarlo.
 */
import {
  buildQuoteMessage,
  buildWhatsappUrl,
  estimateQuote,
  type CreateQuoteInput,
  type CreateQuoteResponse,
  type WhatsappConfig,
} from "@fa/shared";
import { toApiLines, toQuoteLineInputs, type QuoteItem } from "./quoteStore.ts";

export type QuoteContact = Pick<WhatsappConfig, "phoneNumber" | "messageTemplate">;

export interface SendQuoteInput {
  items: readonly QuoteItem[];
  customerName: string;
  phone: string;
  note: string;
}

export interface SendQuoteDeps {
  createQuote: (input: CreateQuoteInput) => Promise<CreateQuoteResponse>;
  fetchWhatsappConfig: () => Promise<QuoteContact>;
  /** Contacto de último recurso si tampoco responde GET /public/whatsapp. */
  fallbackContact: QuoteContact;
  siteUrl: string;
}

export interface SendQuoteResult {
  whatsappUrl: string;
  /** Código de la cotización guardada; null si se armó localmente. */
  code: string | null;
  /** false = la API no la guardó (solo viaja por WhatsApp). */
  saved: boolean;
}

/** Errores de validación del servidor: reintentar con el fallback no los arregla. */
const isRejection = (error: unknown): boolean => {
  const status = (error as { status?: unknown } | null)?.status;
  return status === 400 || status === 422;
};

export async function sendQuote(input: SendQuoteInput, deps: SendQuoteDeps): Promise<SendQuoteResult> {
  try {
    const response = await deps.createQuote({
      customerName: input.customerName,
      phone: input.phone,
      note: input.note,
      lines: toApiLines(input.items),
    });
    return { whatsappUrl: response.whatsappUrl, code: response.code, saved: true };
  } catch (error) {
    if (isRejection(error)) throw error;
  }

  const contact = await deps.fetchWhatsappConfig().catch(() => deps.fallbackContact);
  const quote = estimateQuote(toQuoteLineInputs(input.items));
  const message = buildQuoteMessage(
    { quote, customerName: input.customerName, note: input.note },
    { messageTemplate: contact.messageTemplate },
    { siteUrl: deps.siteUrl },
  );
  return { whatsappUrl: buildWhatsappUrl(contact.phoneNumber, message), code: null, saved: false };
}
