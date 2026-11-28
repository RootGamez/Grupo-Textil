"use client";

import { useId } from "react";

export interface ChipOption {
  id: number | string;
  label: string;
  /** Texto secundario (ej. "+S/ 2"). */
  hint?: string;
  disabled?: boolean;
}

interface ChipGroupProps {
  legend: string;
  /** radio = una opción; checkbox = varias. */
  type: "radio" | "checkbox";
  options: readonly ChipOption[];
  selected: ReadonlySet<number | string>;
  onToggle: (id: number | string) => void;
  required?: boolean;
}

/** Fichas elegibles con inputs nativos (teclado y lectores de pantalla gratis). */
export function ChipGroup({ legend, type, options, selected, onToggle, required }: ChipGroupProps) {
  const name = useId();
  return (
    <fieldset className="cat-fieldset">
      <legend>
        {legend}
        {required && <span className="cat-req"> (obligatorio)</span>}
      </legend>
      <div className="cat-chips">
        {options.map((option) => (
          <label key={option.id} className="cat-chip cat-chip-input" data-disabled={option.disabled || undefined}>
            <input
              type={type}
              name={name}
              checked={selected.has(option.id)}
              disabled={option.disabled}
              onChange={() => onToggle(option.id)}
              // Un radio ya marcado no dispara onChange: permite des-seleccionar un grupo opcional.
              onClick={() => {
                if (type === "radio" && selected.has(option.id) && !required) onToggle(option.id);
              }}
            />
            <span>
              {option.label}
              {option.hint && <small> {option.hint}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
