"use client";

import { m, useScroll, useSpring, useTransform } from "motion/react";
import { Children, createContext, useContext, useRef, type CSSProperties, type ReactNode } from "react";
import { motionTokens, springs } from "@/lib/motion-tokens";

/**
 * La página "se arma y se desarma" con el scroll.
 *
 * Cada pieza está atada a su posición en pantalla (no a un disparador de una sola vez):
 * entra por abajo armándose, se asienta en el centro y al salir por arriba se desarma.
 * Al subir de nuevo, el recorrido se invierte. Con `exitOnly` la pieza ya nace armada
 * (para lo que se ve al cargar, como el hero) y solo se desarma al salir.
 */

type From = "up" | "left" | "right" | "pop";

const { xl, lg, md } = motionTokens.distance;
const ENTRY: Record<From, { x: number; y: number; scale: number; rotate: number }> = {
  up: { x: 0, y: xl, scale: motionTokens.scale.press, rotate: 0 },
  left: { x: -xl, y: lg, scale: motionTokens.scale.press, rotate: -motionTokens.tilt },
  right: { x: xl, y: lg, scale: motionTokens.scale.press, rotate: motionTokens.tilt },
  pop: { x: 0, y: md, scale: motionTokens.scale.assemble, rotate: 0 },
};

/** Puntos del recorrido (0 = asoma por abajo, 1 = sale por arriba): entra, se asienta, sale. */
const ENTER_STOPS = [0, 0.2, 0.82, 1];
const EXIT_ONLY_STOPS = [0, 0.82, 1];
const SCRUB_SPRING = { stiffness: springs.snappy.stiffness, damping: springs.snappy.damping, restDelta: 0.001 };
const CYCLE: readonly From[] = ["left", "up", "right"];

function useAssemble(from: From, exitOnly: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const progress = useSpring(scrollYProgress, SCRUB_SPRING);

  const enter = ENTRY[from];
  const stops = exitOnly ? EXIT_ONLY_STOPS : ENTER_STOPS;
  const values = (entering: number, settled: number, leaving: number) =>
    exitOnly ? [settled, settled, leaving] : [entering, settled, settled, leaving];

  const style = {
    opacity: useTransform(progress, stops, values(0, 1, 0)),
    x: useTransform(progress, stops, values(enter.x, 0, -enter.x / 2)),
    y: useTransform(progress, stops, values(enter.y, 0, -lg)),
    scale: useTransform(progress, stops, values(enter.scale, 1, motionTokens.scale.subtle)),
    rotate: useTransform(progress, stops, values(enter.rotate, 0, -enter.rotate / 2)),
  };
  return { ref, style };
}

const TAGS = { div: m.div, header: m.header, p: m.p, ul: m.ul, ol: m.ol, li: m.li } as const;
type Tag = keyof typeof TAGS;

interface BaseProps {
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

interface ScrubProps extends BaseProps {
  from?: From;
  exitOnly?: boolean;
}

function Scrub({ as, from = "up", exitOnly = false, className, style, children }: ScrubProps & { as: Tag }) {
  const { ref, style: scrubStyle } = useAssemble(from, exitOnly);
  const Component = TAGS[as] as typeof m.div;
  return (
    <Component ref={ref} data-scrub="" style={{ ...style, ...scrubStyle }} className={`rm-static ${className ?? ""}`}>
      {children}
    </Component>
  );
}

export function Appear({ as = "div", ...rest }: ScrubProps & { as?: Tag }) {
  return <Scrub as={as} {...rest} />;
}

const IndexContext = createContext(0);

/** Lista cuyos elementos se arman desde lados distintos (izquierda, abajo, derecha). */
export function Stagger({ as = "ul", className, style, children }: BaseProps & { as?: "ul" | "ol" | "div" }) {
  const Tag = as;
  return (
    <Tag className={className} style={style}>
      {Children.map(children, (child, index) => (
        <IndexContext.Provider value={index}>{child}</IndexContext.Provider>
      ))}
    </Tag>
  );
}

export function StaggerItem({ as = "li", from, ...rest }: ScrubProps & { as?: "li" | "div" }) {
  const index = useContext(IndexContext);
  return <Scrub as={as} from={from ?? CYCLE[index % CYCLE.length]} {...rest} />;
}
