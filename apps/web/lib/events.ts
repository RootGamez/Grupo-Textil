/**
 * Eventos de analítica del catálogo (POST /public/events). Fire-and-forget.
 * Una vista por ítem y sesión de pestaña, para no inflar el conteo al recargar.
 */
import { trackEvent } from "@/lib/catalogApi";

type Target = { productId: number } | { serviceId: number };

const viewedKey = (target: Target): string =>
  "productId" in target ? `fa-view-p-${target.productId}` : `fa-view-s-${target.serviceId}`;

export function trackView(target: Target): void {
  try {
    const key = viewedKey(target);
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {
    // Sin sessionStorage (modo privado): se registra igual.
  }
  trackEvent({ ...target, type: "view" });
}

export function trackQuoteClick(target: Target): void {
  trackEvent({ ...target, type: "quote_click" });
}
