import { todayLocal, type ReportRange } from '@fa/shared';
import { PERIOD_OPTIONS, type PeriodChoice } from '../../lib/ops/reportView';
import { Chip } from '../ops/shared';
import { DateRangePicker } from '../ui/DateRangePicker';
import { Select } from '../ui/Select';
import { SwitchField } from '../ui/Switch';

interface PeriodBarProps {
  choice: PeriodChoice;
  onChoice: (choice: PeriodChoice) => void;
  custom: ReportRange;
  onCustom: (range: ReportRange) => void;
  stalls: Array<{ id: number; name: string }>;
  stall: string;
  onStall: (value: string) => void;
  compare: boolean;
  onCompare: (value: boolean) => void;
}

/** Períodos rápidos (hoy, 7 días, este mes…), rango propio, puesto y comparación. */
export function PeriodBar({ choice, onChoice, custom, onCustom, stalls, stall, onStall, compare, onCompare }: PeriodBarProps) {
  return (
    <div className="grid gap-3">
      <section aria-label="Período" className="flex flex-wrap gap-2">
        {PERIOD_OPTIONS.map((option) => (
          <Chip key={option.value} selected={choice === option.value} onClick={() => onChoice(option.value)}>
            {option.label}
          </Chip>
        ))}
        <Chip selected={choice === 'custom'} onClick={() => onChoice('custom')}>
          Otro rango
        </Chip>
      </section>
      <div className="grid gap-3 md:grid-cols-3">
        {choice === 'custom' && <DateRangePicker label="Rango" value={custom} onValueChange={onCustom} max={todayLocal()} />}
        <Select label="Puesto" value={stall} onValueChange={onStall} options={[{ value: '', label: 'Todos los puestos' }, ...stalls.map((s) => ({ value: String(s.id), label: s.name }))]} />
        <SwitchField label="Comparar con el período anterior" checked={compare} onCheckedChange={onCompare} variant="card" />
      </div>
    </div>
  );
}
