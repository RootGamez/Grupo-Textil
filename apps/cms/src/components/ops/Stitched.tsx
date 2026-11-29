import type { ComponentProps } from 'react';
import { cn } from '../../lib/utils';

/** Paleta celeste y blanco (diseño corregido); local hasta que index.css exponga tokens. Rojo solo para errores y acciones destructivas. */
export const FABRIC = {
  primary: '#0a6aa8',
  deep: '#08507f',
  sky: '#3aaee8',
  mid: '#1279bb',
  light: '#cfeafb',
  bg: '#ffffff',
  ink: '#0b3550',
} as const;

const STITCH =
  "relative rounded-xl bg-card text-card-foreground after:pointer-events-none after:absolute after:inset-[5px] after:rounded-[8px] after:border-2 after:border-dashed after:border-[#0a6aa8]/40 after:content-['']";

/** Tarjeta con costura punteada (borde discontinuo interior), el sello del CMS. */
export function Stitched({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn(STITCH, 'border border-border shadow-[var(--sombra)]', className)} {...props} />;
}

/** Título de sección con línea de ruedo: texto condensado en mayúsculas + hilo punteado. */
export function SectionTitle({ children, aside }: { children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <h2 className="font-display text-sm font-extrabold uppercase tracking-[0.12em] text-[#0a6aa8]">{children}</h2>
      <span className="flex-1 border-t-2 border-dashed border-[#0a6aa8]/25" aria-hidden="true" />
      {aside}
    </div>
  );
}
