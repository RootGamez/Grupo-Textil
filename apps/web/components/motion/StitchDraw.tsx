"use client";

import { m } from "motion/react";
import { inViewOnce, motionTokens } from "@/lib/motion-tokens";

/** Hebra de hilo que se dibuja sola con la aguja al final: guiño al bordado. */
export function StitchDraw({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 260 120" fill="none" aria-hidden="true" className={className}>
      <m.path
        d="M8 92 C 40 92, 44 28, 82 28 S 124 98, 156 70 S 196 24, 236 52"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={inViewOnce}
        transition={{ duration: motionTokens.duration.crawl * 1.6, ease: motionTokens.easing.smooth }}
      />
      <m.g
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={inViewOnce}
        transition={{ delay: motionTokens.duration.crawl * 1.4, duration: motionTokens.duration.normal }}
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      >
        <path d="M236 52 L 254 40" />
        <ellipse cx="256" cy="38.5" rx="4.5" ry="2.4" transform="rotate(-33 256 38.5)" />
      </m.g>
    </svg>
  );
}
