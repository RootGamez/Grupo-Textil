import { Minus, Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';
import type { ActiveLocation } from '../../lib/ops/hooks';
import { ErrorState } from '../ui/ErrorState';
import { Skeleton } from '../ui/Skeleton';
import { Stitched } from './Stitched';

/** Selector de puesto para admin/owner (chips grandes). El vendedor no lo ve: opera en el suyo. */
export function StallPicker({ active }: { active: ActiveLocation }) {
  if (!active.isAdmin || active.locations.length < 2) return null;
  return (
    <div role="group" aria-label="Puesto" className="flex flex-wrap gap-2">
      {active.locations.map((location) => {
        const selected = location.id === active.locationId;
        return (
          <button
            key={location.id}
            type="button"
            aria-pressed={selected}
            onClick={() => active.setLocationId(location.id)}
            className={cn(
              'min-h-11 cursor-pointer rounded-lg border-2 px-4 font-display text-sm font-extrabold uppercase tracking-wide transition-colors',
              selected ? 'border-[#0a6aa8] bg-[#0a6aa8] text-white' : 'border-border bg-card text-[#0a6aa8] hover:border-[#0a6aa8]/50',
            )}
          >
            {location.name}
          </button>
        );
      })}
    </div>
  );
}

interface StatTileProps {
  label: string;
  value: string;
  hint?: ReactNode;
  tone?: 'default' | 'good' | 'warn' | 'bad';
}

const TONE: Record<NonNullable<StatTileProps['tone']>, string> = {
  default: 'text-[#0a6aa8]',
  good: 'text-[#1279bb]',
  warn: 'text-[#08507f]',
  bad: 'text-[#c13526]',
};

/** Cifra grande con etiqueta condensada. */
export function StatTile({ label, value, hint, tone = 'default' }: StatTileProps) {
  return (
    <Stitched className="flex min-w-0 flex-col gap-1 p-4">
      <span className="font-display text-xs font-bold uppercase tracking-[0.1em] text-text-muted">{label}</span>
      <span className={cn('font-display text-3xl font-extrabold leading-none tabular-nums', TONE[tone])}>{value}</span>
      {hint && <span className="text-xs text-text-muted">{hint}</span>}
    </Stitched>
  );
}

interface QueryStateProps {
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
  /** Alto del esqueleto mientras carga. */
  skeletonClass?: string;
  children: ReactNode;
}

/** Carga → esqueleto, error → reintento, listo → contenido. */
export function QueryState({ loading, error, onRetry, skeletonClass = 'h-40', children }: QueryStateProps) {
  if (error) return <ErrorState message={error} onRetry={onRetry} />;
  if (loading) return <Skeleton className={cn('w-full', skeletonClass)} />;
  return <>{children}</>;
}

interface QtyStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  label: string;
}

/** Cantidad con botones de 48 px: pensado para el pulgar. */
export function QtyStepper({ value, onChange, min = 1, label }: QtyStepperProps) {
  const button =
    'inline-flex size-12 cursor-pointer items-center justify-center rounded-lg border-2 border-[#0a6aa8]/40 bg-card text-[#0a6aa8] transition-colors hover:bg-[#0a6aa8]/10 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <div className="inline-flex items-center gap-1.5" role="group" aria-label={label}>
      <button type="button" className={button} aria-label="Quitar uno" disabled={value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
        <Minus className="size-5" aria-hidden="true" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        aria-label={label}
        value={value}
        onChange={(event) => {
          const parsed = Number(event.target.value.replace(/\D/g, ''));
          onChange(Math.max(min, parsed || min));
        }}
        onFocus={(event) => event.target.select()}
        className="h-12 w-14 rounded-lg border-2 border-border bg-surface text-center font-display text-xl font-extrabold tabular-nums outline-none focus:border-primary"
      />
      <button type="button" className={button} aria-label="Agregar uno" onClick={() => onChange(value + 1)}>
        <Plus className="size-5" aria-hidden="true" />
      </button>
    </div>
  );
}

/** Chip táctil (talla, color, método de pago…). */
export function Chip({
  selected,
  onClick,
  children,
  disabled,
  className,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        'min-h-12 min-w-12 cursor-pointer rounded-lg border-2 px-3.5 font-display text-base font-extrabold uppercase tracking-wide transition-colors disabled:cursor-not-allowed disabled:opacity-40',
        selected ? 'border-[#0a6aa8] bg-[#0a6aa8] text-white' : 'border-[#0a6aa8]/30 bg-card text-[#0a6aa8] hover:border-[#0a6aa8]/60',
        className,
      )}
    >
      {children}
    </button>
  );
}
