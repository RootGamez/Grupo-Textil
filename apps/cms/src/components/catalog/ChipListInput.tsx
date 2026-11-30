import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { useFieldId } from '../ui/useFieldId';

interface ChipListInputProps {
  label: string;
  values: readonly string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
  /** Atajos de un toque (p. ej. S, M, L). */
  suggestions?: readonly string[];
  max?: number;
}

/** Lista de valores cortos (tallas, colores): escribe y pulsa Enter, o toca una sugerencia. */
export function ChipListInput({ label, values, onChange, placeholder, suggestions = [], max = 20 }: ChipListInputProps) {
  const [draft, setDraft] = useState('');
  const inputId = useFieldId();
  const has = (value: string) => values.some((v) => v.toLowerCase() === value.toLowerCase());

  function add(raw: string) {
    const value = raw.trim();
    if (!value || has(value) || values.length >= max) return;
    onChange([...values, value]);
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="text-sm font-bold font-display uppercase tracking-wider text-navy">
        {label}
      </label>
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {values.map((value) => (
            <li key={value}>
              <button
                type="button"
                onClick={() => onChange(values.filter((v) => v !== value))}
                aria-label={`Quitar ${value}`}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-md bg-tape px-3 font-semibold text-deep hover:bg-lime-strong"
              >
                {value}
                <X className="size-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <Input
          id={inputId}
          value={draft}
          placeholder={placeholder}
          maxLength={40}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add(draft);
              setDraft('');
            }
          }}
        />
        <Button
          variant="success-outline"
          size="icon"
          aria-label={`Agregar ${label.toLowerCase()}`}
          onClick={() => {
            add(draft);
            setDraft('');
          }}
        >
          <Plus aria-hidden="true" />
        </Button>
      </div>
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label={`Sugerencias de ${label.toLowerCase()}`}>
          {suggestions
            .filter((s) => !has(s))
            .map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                onClick={() => add(suggestion)}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-input bg-white px-3 text-sm font-semibold text-navy hover:bg-muted"
              >
                + {suggestion}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
