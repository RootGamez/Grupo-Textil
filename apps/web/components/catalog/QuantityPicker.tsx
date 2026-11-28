"use client";

import { useId } from "react";
import { Cosido } from "@/components/fabric/Cosido";
import { TapeRange } from "@/components/fabric/TapeRange";
import { clampQuantity, MAX_LINE_QUANTITY } from "@/lib/quoteStore";

interface QuantityPickerProps {
  value: number;
  onChange: (value: number) => void;
}

/** Cantidad: cinta métrica para tantear y campo numérico + botones para precisar. */
export function QuantityPicker({ value, onChange }: QuantityPickerProps) {
  const uid = useId();
  return (
    <div className="cat-qty">
      <div className="campo">
        <label htmlFor={`${uid}-num`}>Cantidad</label>
        <div className="cat-stepper">
          <button type="button" className="cat-step" aria-label="Quitar una unidad" disabled={value <= 1} onClick={() => onChange(clampQuantity(value - 1))}>
            −
          </button>
          <Cosido className="bolsillo">
            <input
              id={`${uid}-num`}
              type="number"
              inputMode="numeric"
              min={1}
              max={MAX_LINE_QUANTITY}
              value={value}
              onChange={(event) => onChange(clampQuantity(Number(event.target.value)))}
            />
          </Cosido>
          <button type="button" className="cat-step" aria-label="Agregar una unidad" disabled={value >= MAX_LINE_QUANTITY} onClick={() => onChange(clampQuantity(value + 1))}>
            +
          </button>
        </div>
      </div>
      <TapeRange id={`${uid}-cinta`} label="O desliza la cinta para tantear" value={value} onChange={(next) => onChange(clampQuantity(next))} />
    </div>
  );
}
