/**
 * Cliente de la API pública (docs/DOMAIN.md §8). Todas las llamadas ocurren
 * en el navegador: el sitio es export estático y el build nunca toca la API.
 */
import type {
  CreateQuoteInput,
  CreateQuoteResponse,
  ProductDetail,
  PublicCatalog,
  RegisterEventInput,
  ServiceDetail,
  WhatsappConfig,
} from "@fa/shared";
import { api, ApiError } from "@/lib/api";

async function requireData<T>(promise: Promise<T | undefined>): Promise<T> {
  const data = await promise;
  if (data === undefined) throw new ApiError(502, "Respuesta vacía del servidor");
  return data;
}

export const fetchCatalog = (signal?: AbortSignal): Promise<PublicCatalog> =>
  requireData(api.get<PublicCatalog>("/public/catalog", signal));

export const fetchProduct = (slug: string, signal?: AbortSignal): Promise<ProductDetail> =>
  requireData(api.get<ProductDetail>(`/public/products/${encodeURIComponent(slug)}`, signal));

export const fetchService = (slug: string, signal?: AbortSignal): Promise<ServiceDetail> =>
  requireData(api.get<ServiceDetail>(`/public/services/${encodeURIComponent(slug)}`, signal));

export const fetchWhatsappConfig = (signal?: AbortSignal): Promise<Pick<WhatsappConfig, "phoneNumber" | "messageTemplate">> =>
  requireData(api.get<Pick<WhatsappConfig, "phoneNumber" | "messageTemplate">>("/public/whatsapp", signal));

export const createQuote = (input: CreateQuoteInput): Promise<CreateQuoteResponse> =>
  requireData(api.post<CreateQuoteResponse>("/public/quotes", input));

/** Telemetría fire-and-forget: perder un evento nunca debe afectar al visitante. */
export function trackEvent(event: RegisterEventInput): void {
  api.post("/public/events", event).catch(() => undefined);
}
