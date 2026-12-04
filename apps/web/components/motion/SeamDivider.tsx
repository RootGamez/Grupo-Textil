"use client";

import { m, useScroll, useTransform } from "motion/react";
import { useRef } from "react";

/**
 * Costura entre dos bloques claros: una aguja cose la línea de izquierda a derecha
 * según se hace scroll, para que el salto de un bloque a otro se sienta como un
 * recorrido y no como un corte.
 */
export function SeamDivider() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 95%", "start 50%"] });
  const x = useTransform(scrollYProgress, [0, 1], ["-100%", "0%"]);

  return (
    <div ref={ref} aria-hidden="true" className="container-fa relative h-12 overflow-hidden">
      <m.div style={{ x }} className="rm-static absolute inset-x-4 top-1/2 -translate-y-1/2">
        <div className="border-t-2 border-dashed border-[var(--blue-d)]/70" />
        <svg
          viewBox="0 0 48 16"
          className="absolute -right-1 top-1/2 h-4 w-12 -translate-y-1/2 text-[var(--navy)]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        >
          <path d="M2 8h38" />
          <ellipse cx="42" cy="8" rx="3.2" ry="1.8" />
        </svg>
      </m.div>
    </div>
  );
}
