import type { OrderStatus } from '@fa/shared';
import { ORDER_STATUS_STYLE, orderStatusLabel } from '../../lib/orderStatus';
import { cn } from '../../lib/utils';

/**
 * Etiqueta cosida por estado. Colores, icono y texto salen de `lib/orderStatus`
 * para que tablero, tarjeta y detalle coincidan.
 */
interface StatusTagProps {
  status: OrderStatus;
  /** Etiqueta corta («Producción», «Listo»): para tarjetas angostas. */
  short?: boolean;
  className?: string;
}

export function StatusTag({ status, short, className }: StatusTagProps) {
  const { tag, thread, icon: Icon, shortLabel } = ORDER_STATUS_STYLE[status];
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center gap-1.5 rounded-[3px] px-3 py-1 font-display text-xs font-extrabold uppercase tracking-[0.08em] after:pointer-events-none after:absolute after:inset-x-[3px] after:inset-y-[2px] after:rounded-[2px] after:border after:border-dashed after:border-[color:var(--thread)] after:content-['']",
        tag,
        thread,
        className,
      )}
    >
      <Icon className="size-3.5" aria-hidden="true" />
      {short ? shortLabel : orderStatusLabel(status)}
    </span>
  );
}
