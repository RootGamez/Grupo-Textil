"use client";

import { WovenButton, type ButtonVariant } from "@/components/fabric/WovenButton";
import { useQuote } from "@/lib/quote";
import type { ReactNode } from "react";

interface CatalogLinkProps {
  variant?: ButtonVariant;
  mini?: boolean;
  block?: boolean;
  className?: string;
  children?: ReactNode;
}

/**
 * Botón de acceso al catálogo. Si el cliente ya eligió prendas, muestra cuántas unidades
 * lleva en "Mi cotización" para que vea que su avance sigue ahí.
 */
export function CatalogLink({ variant = "tejida", children = "Ver catálogo", ...rest }: CatalogLinkProps) {
  const { count, hydrated } = useQuote();
  const showCount = variant === "tejida" && hydrated && count > 0;
  return (
    <WovenButton href="/catalogo/" variant={variant} {...rest}>
      {children}
      {showCount && (
        <span className="cat-badge" aria-label={`${count} ${count === 1 ? "unidad" : "unidades"} en tu cotización`}>
          {count}
        </span>
      )}
    </WovenButton>
  );
}
