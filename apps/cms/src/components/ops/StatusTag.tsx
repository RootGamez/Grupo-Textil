import { Ban, CheckCircle2, Clock, PackageCheck, Scissors, type LucideIcon } from 'lucide-react';
import { ORDER_STATUS_LABELS, type OrderStatus } from '@fa/shared';
import { cn } from '../../lib/utils';

/**
 * Etiqueta cosida por estado, en tonos celeste. Cada estado se distingue además
 * por icono y texto (no solo por color): Pendiente claro, En producción celeste,
 * Listo azul medio, Entregado azul profundo, Cancelado contorno tachado.
 */
const TAG_STYLES: Record<OrderStatus, { classes: string; icon: LucideIcon }> = {
  pending: { classes: 'bg-[#cfeafb] text-[#08507f] [--thread:rgba(8,80,127,0.55)]', icon: Clock },
  in_production: { classes: 'bg-[#3aaee8] text-[#0b3550] [--thread:rgba(11,53,80,0.55)]', icon: Scissors },
  ready: { classes: 'bg-[#1279bb] text-white [--thread:rgba(255,255,255,0.8)]', icon: CheckCircle2 },
  delivered: { classes: 'bg-[#08507f] text-white [--thread:rgba(255,255,255,0.8)]', icon: PackageCheck },
  cancelled: { classes: 'bg-white text-[#08507f] line-through ring-1 ring-[#08507f]/40 [--thread:rgba(8,80,127,0.4)]', icon: Ban },
};

interface StatusTagProps {
  status: OrderStatus;
  className?: string;
}

export function StatusTag({ status, className }: StatusTagProps) {
  const { classes, icon: Icon } = TAG_STYLES[status];
  return (
    <span
      className={cn(
        "relative inline-flex items-center gap-1.5 rounded-[3px] px-3 py-1 font-display text-xs font-extrabold uppercase tracking-[0.08em] after:pointer-events-none after:absolute after:inset-x-[3px] after:inset-y-[2px] after:rounded-[2px] after:border after:border-dashed after:border-[color:var(--thread)] after:content-['']",
        classes,
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {ORDER_STATUS_LABELS[status]}
    </span>
  );
}
