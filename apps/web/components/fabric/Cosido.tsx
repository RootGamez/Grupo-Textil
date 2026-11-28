import type { CSSProperties, ElementType, ReactNode } from "react";

export type Thread = "" | "hilo-navy" | "hilo-oro" | "hilo-rojo";

interface CosidoProps {
  as?: ElementType;
  /** Clases de textura / extra (ej. "tx-felt relieve"). */
  className?: string;
  thread?: Thread;
  style?: CSSProperties;
  children?: ReactNode;
}

/** Pieza de tela con borde cosido (costura punteada). */
export function Cosido({ as: Tag = "div", className = "", thread = "", style, children }: CosidoProps) {
  const cls = ["cosido", thread, className].filter(Boolean).join(" ");
  return (
    <Tag className={cls} style={style}>
      {children}
    </Tag>
  );
}
