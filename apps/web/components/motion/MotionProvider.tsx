"use client";

import { LazyMotion, MotionConfig, domAnimation } from "motion/react";
import type { ReactNode } from "react";

/**
 * Carga solo las funciones de animación que usamos (~5 kB) y respeta
 * `prefers-reduced-motion`: con esa preferencia, las transformaciones se apagan
 * y solo quedan fundidos de opacidad.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
