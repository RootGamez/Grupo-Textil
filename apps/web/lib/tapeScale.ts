/**
 * Escala de la cinta métrica: una única correspondencia valor <-> posición
 * compartida por la perilla, las marcas y las etiquetas.
 *
 * Las etiquetas van equiespaciadas en la cinta y la escala es lineal por tramos
 * entre ellas, así la perilla cae exactamente sobre la etiqueta de su valor.
 */

export interface TapeMark {
  readonly value: number;
  readonly label: string;
}

export const TAPE_MARKS: readonly TapeMark[] = [
  { value: 1, label: "1" },
  { value: 12, label: "12" },
  { value: 25, label: "25" },
  { value: 50, label: "50" },
  { value: 75, label: "75" },
  { value: 100, label: "100+" },
];

/** Resolución del input range (posición entera 0..TAPE_STEPS). Múltiplo de los tramos. */
export const TAPE_STEPS = 1000;

const SEGMENTS = TAPE_MARKS.length - 1;

/** Valor de la marca `index` (los índices internos siempre son válidos). */
const markValue = (index: number): number => TAPE_MARKS[index]?.value ?? 0;

export const TAPE_MIN = markValue(0);
export const TAPE_MAX = markValue(SEGMENTS);

/** Posición (0..1) de la marca `index`. */
export const markFraction = (index: number): number => index / SEGMENTS;

/** Valor -> posición 0..1. Fuera de rango se fija en los extremos. */
export function valueToFraction(value: number): number {
  if (!Number.isFinite(value) || value <= TAPE_MIN) return 0;
  if (value >= TAPE_MAX) return 1;
  for (let i = 0; i < SEGMENTS; i += 1) {
    const from = markValue(i);
    const to = markValue(i + 1);
    if (value <= to) return (i + (value - from) / (to - from)) / SEGMENTS;
  }
  return 1;
}

/** Posición 0..1 -> valor entero. Fuera de rango se acota. */
export function fractionToValue(fraction: number): number {
  if (!Number.isFinite(fraction) || fraction <= 0) return TAPE_MIN;
  if (fraction >= 1) return TAPE_MAX;
  const scaled = fraction * SEGMENTS;
  const i = Math.min(SEGMENTS - 1, Math.floor(scaled));
  const from = markValue(i);
  const to = markValue(i + 1);
  return Math.round(from + (scaled - i) * (to - from));
}

export const valueToSteps = (value: number): number => Math.round(valueToFraction(value) * TAPE_STEPS);

export const stepsToValue = (steps: number): number => fractionToValue(steps / TAPE_STEPS);

/** Centro de la perilla nativa: el recorrido real es (100% - ancho de perilla). */
export const thumbCenterCss = (fraction: number, thumbPx: number): string =>
  `calc(${thumbPx / 2}px + (100% - ${thumbPx}px) * ${fraction})`;
