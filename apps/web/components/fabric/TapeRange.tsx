interface TapeRangeProps {
  id: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  onChange: (value: number) => void;
}

const MARKS = ["1", "12", "25", "50", "75", "100+"];

/** Selector de cantidad con forma de cinta métrica. */
export function TapeRange({ id, label, value, min = 1, max = 100, onChange }: TapeRangeProps) {
  return (
    <div>
      <label className="ayuda" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="cinta-range"
        type="range"
        min={min}
        max={max}
        value={Math.min(max, Math.max(min, value))}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <div className="cinta-num" aria-hidden="true">
        {MARKS.map((m) => (
          <span key={m}>{m}</span>
        ))}
      </div>
    </div>
  );
}
