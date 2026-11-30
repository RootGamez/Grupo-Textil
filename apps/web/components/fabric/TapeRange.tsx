import {
  TAPE_MARKS,
  TAPE_MAX,
  TAPE_MIN,
  TAPE_STEPS,
  markFraction,
  stepsToValue,
  thumbCenterCss,
  valueToSteps,
} from "@/lib/tapeScale";

interface TapeRangeProps {
  id: string;
  label: string;
  value: number;
  onChange: (value: number) => void;
}

/** Debe coincidir con el ancho de la perilla en globals.css (.cinta-range). */
const THUMB_PX = 28;

/** Selector de cantidad con forma de cinta métrica. */
export function TapeRange({ id, label, value, onChange }: TapeRangeProps) {
  const steps = valueToSteps(value);
  return (
    <div>
      <label className="ayuda" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="cinta-range"
        type="range"
        min={0}
        max={TAPE_STEPS}
        step={1}
        value={steps}
        aria-valuemin={TAPE_MIN}
        aria-valuemax={TAPE_MAX}
        aria-valuenow={Math.min(value, TAPE_MAX)}
        aria-valuetext={`${value} unidades`}
        onChange={(e) => {
          const next = Number(e.target.value);
          // Si la perilla no se movió de la posición actual, no pisamos un valor exacto (p. ej. 150).
          if (next !== steps) onChange(stepsToValue(next));
        }}
      />
      <div className="cinta-num" aria-hidden="true">
        {TAPE_MARKS.map((mark, index) => (
          <span key={mark.label} style={{ left: thumbCenterCss(markFraction(index), THUMB_PX) }}>
            {mark.label}
          </span>
        ))}
      </div>
    </div>
  );
}
