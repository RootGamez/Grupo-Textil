import type { ReactNode } from "react";
import { HangThread, SafetyPin } from "./icons";

interface HangTagProps {
  name: string;
  subtitle: string;
  children?: ReactNode;
}

/** Etiqueta colgante con hilo e imperdible. `children` suele ser la regla de precios. */
export function HangTag({ name, subtitle, children }: HangTagProps) {
  return (
    <article className="colgante-wrap">
      <HangThread />
      <div className="colgante">
        <SafetyPin />
        <h3 className="nm">{name}</h3>
        <div className="sub">{subtitle}</div>
        {children}
      </div>
    </article>
  );
}
