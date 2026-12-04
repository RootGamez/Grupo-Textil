"use client";

import { animate, useInView, useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { motionTokens } from "@/lib/motion-tokens";
import { formatStat, parseStat } from "@/lib/statValue";

/** Cifra que sube de 0 al valor final al entrar en pantalla. El lector de pantalla oye solo el valor final. */
export function CountUp({ value }: { value: string }) {
  const parts = useMemo(() => parseStat(value), [value]);
  const ref = useRef<HTMLSpanElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-60px" });
  const reduce = useReducedMotion();
  const [text, setText] = useState(value);

  useLayoutEffect(() => {
    if (parts && !reduce) setText(formatStat(parts, 0));
  }, [parts, reduce]);

  useEffect(() => {
    if (!isInView || !parts || reduce) return;
    const controls = animate(0, parts.target, {
      duration: motionTokens.duration.crawl,
      ease: motionTokens.easing.smooth,
      onUpdate: (v) => setText(formatStat(parts, v)),
    });
    return () => controls.stop();
  }, [isInView, parts, reduce]);

  return (
    <span ref={ref}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true">{text}</span>
    </span>
  );
}
