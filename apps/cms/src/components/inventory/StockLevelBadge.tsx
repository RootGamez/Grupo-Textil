import { Badge } from '../ui/badge';
import type { StockLevel } from './stockCards';

const CONFIG: Partial<Record<StockLevel, { variant: 'danger' | 'warning' | 'muted'; label: string }>> = {
  negative: { variant: 'danger', label: 'En negativo' },
  zero: { variant: 'muted', label: 'Agotado' },
  low: { variant: 'warning', label: 'Poco stock' },
};

/** Indicador discreto de estado; no pinta nada cuando el stock es normal. */
export function StockLevelBadge({ level }: { level: StockLevel }) {
  const config = CONFIG[level];
  return config ? <Badge variant={config.variant}>{config.label}</Badge> : null;
}
