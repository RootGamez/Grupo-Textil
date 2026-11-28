"use client";

import { useEffect, useState } from "react";

/**
 * Slug de la URL real (`/catalogo/p/{slug}/` o `/catalogo/s/{slug}/`).
 *
 * El export estático solo genera la página "molde" `/catalogo/p/_/`; el Worker
 * (worker.ts) la sirve para cualquier slug, así que el slug se lee del
 * `location` en el navegador. `undefined` = aún no leído (primer render, igual
 * al HTML estático); `null` = la URL no trae un slug válido.
 */
export function useRouteSlug(segment: "p" | "s"): string | null | undefined {
  const [slug, setSlug] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const match = new RegExp(`^/catalogo/${segment}/([^/]+)/?$`).exec(window.location.pathname);
    const raw = match?.[1];
    if (!raw || raw === "_") {
      setSlug(null);
      return;
    }
    try {
      setSlug(decodeURIComponent(raw));
    } catch {
      setSlug(null);
    }
  }, [segment]);

  return slug;
}
