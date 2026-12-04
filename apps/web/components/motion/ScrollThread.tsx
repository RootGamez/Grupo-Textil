"use client";

import { m, useScroll, useSpring, useTransform } from "motion/react";
import { springs } from "@/lib/motion-tokens";

/** Hilo de costura en el borde superior: se va cosiendo a medida que se recorre la página. */
export function ScrollThread() {
  const { scrollYProgress } = useScroll();
  const smooth = useSpring(scrollYProgress, { stiffness: springs.snappy.stiffness, damping: springs.snappy.damping });
  const clipPath = useTransform(smooth, (v) => `inset(0 ${(1 - v) * 100}% 0 0)`);

  return (
    <m.div
      aria-hidden="true"
      style={{ clipPath }}
      className="fixed inset-x-0 top-0 z-50 h-[4px] motion-reduce:hidden"
    >
      <div className="h-full w-full bg-[repeating-linear-gradient(90deg,var(--navy)_0_9px,transparent_9px_14px)]" />
    </m.div>
  );
}
