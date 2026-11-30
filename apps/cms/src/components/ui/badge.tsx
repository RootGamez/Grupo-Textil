import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

/**
 * Etiqueta cosida de estado (tag-sew): Barlow Condensed en mayúsculas con un
 * pespunte punteado. Los tonos semánticos (info/warning/danger/success) llevan
 * texto oscuro o claro con contraste AA sobre su fondo.
 */
const badgeVariants = cva('tag-sew', {
  variants: {
    variant: {
      primary: 'bg-navy text-white [--thread:rgba(255,255,255,.55)]',
      accent: 'bg-tape text-deep [--thread:rgba(8,80,127,.5)]',
      sky: 'bg-thread text-white [--thread:rgba(255,255,255,.55)]',
      danger: 'bg-thread text-white [--thread:rgba(255,255,255,.55)]',
      success: 'bg-success text-success-foreground [--thread:rgba(255,255,255,.55)]',
      info: 'bg-info-bg text-info-fg border border-navy/30 [--thread:rgba(8,80,127,.45)]',
      warning: 'bg-warning-bg text-warning-fg [--thread:rgba(255,255,255,.55)]',
      caution: 'bg-warning text-warning-foreground [--thread:rgba(59,38,0,.45)]',
      muted: 'bg-muted text-muted-foreground [--thread:rgba(77,107,128,.45)]',
      outline: 'bg-white text-ink [--thread:rgba(11,53,80,.4)] border border-input',
    },
  },
  defaultVariants: { variant: 'primary' },
});

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}
export { badgeVariants };
