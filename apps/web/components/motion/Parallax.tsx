"use client";

import { m, useScroll, useTransform } from "motion/react";
import { useRef, type ReactNode } from "react";
import { motionTokens } from "@/lib/motion-tokens";

/** Desplaza el contenido un poco más lento que el scroll: da profundidad sin distraer. */
export function Parallax({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y = useTransform(scrollYProgress, [0, 1], [motionTokens.distance.lg, -motionTokens.distance.lg]);

  return (
    <m.div ref={ref} style={{ y }} className={`rm-static ${className ?? ""}`}>
      {children}
    </m.div>
  );
}
