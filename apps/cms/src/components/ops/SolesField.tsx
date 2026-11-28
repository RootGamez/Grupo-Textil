import { useEffect, useState } from 'react';
import { centsToInput, parseSolesInput } from '../../lib/ops/money';
import { Field, fieldA11y, fieldClassName } from '../ui/FormField';
import { useFieldId } from '../ui/useFieldId';
import { cn } from '../../lib/utils';

interface SolesFieldProps {
  label: string;
  /** Monto controlado en céntimos; null = vacío. */
  valueCents: number | null;
  onChange: (cents: number | null) => void;
  error?: string;
  hint?: string;
  placeholder?: string;
  /** `lg` para el cobro en el puesto (texto grande, una mano). */
  size?: 'md' | 'lg';
  className?: string;
  id?: string;
}

/**
 * Monto en soles con teclado numérico (`inputMode="decimal"`). Mantiene su
 * propio texto para dejar escribir "12." sin saltos y entrega céntimos.
 */
export function SolesField({ label, valueCents, onChange, error, hint, placeholder = '0.00', size = 'md', className, id }: SolesFieldProps) {
  const fieldId = useFieldId(id);
  const [text, setText] = useState(() => centsToInput(valueCents));

  useEffect(() => {
    if (parseSolesInput(text) !== valueCents) setText(centsToInput(valueCents));
    // Solo sincroniza cuando el valor cambia desde fuera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valueCents]);

  function handleChange(raw: string) {
    if (!/^[\d.,\s]*$/.test(raw)) return;
    setText(raw);
    onChange(parseSolesInput(raw));
  }

  return (
    <Field label={label} htmlFor={fieldId} error={error} hint={hint} className={className}>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center font-display font-bold text-text-muted">S/</span>
        <input
          id={fieldId}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="done"
          placeholder={placeholder}
          value={text}
          onChange={(event) => handleChange(event.target.value)}
          onFocus={(event) => event.target.select()}
          {...fieldA11y(fieldId, error, hint)}
          className={cn(fieldClassName, 'pl-10 tabular-nums font-bold', size === 'lg' ? 'min-h-14 text-2xl' : 'min-h-12 text-base')}
        />
      </div>
    </Field>
  );
}
