import { toCents } from '@fa/shared';
import { NumberField } from './NumberField';

interface MoneyFieldProps {
  label: string;
  /** Monto en céntimos (`*_cents`); `null` = campo vacío. */
  valueCents: number | null;
  onChangeCents: (cents: number | null) => void;
  id?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}

/**
 * Campo de dinero: el usuario escribe soles ("12.50", teclado decimal) y el
 * formulario guarda céntimos enteros (`toCents` limpia el ruido de los floats).
 */
export function MoneyField({ valueCents, onChangeCents, placeholder = '0.00', ...rest }: MoneyFieldProps) {
  return (
    <NumberField
      {...rest}
      prefix="S/"
      min={0}
      placeholder={placeholder}
      inputMode="decimal"
      value={valueCents === null ? null : valueCents / 100}
      onValueChange={(soles) => {
        if (soles === null) return onChangeCents(null);
        try {
          onChangeCents(toCents(soles));
        } catch {
          onChangeCents(null);
        }
      }}
    />
  );
}
