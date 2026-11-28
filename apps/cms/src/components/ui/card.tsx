import * as React from 'react';
import { cn } from '../../lib/utils';

interface CardProps extends React.ComponentProps<'div'> {
  /** Pespunte punteado interior (por defecto sí). Desactívalo en filas densas. */
  stitch?: boolean;
}

/** Tarjeta de trabajo: blanca, sin textura, con costura punteada discreta. */
export function Card({ className, stitch = true, ...props }: CardProps) {
  return (
    <div
      className={cn(
        'flex flex-col overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-sticker',
        stitch && 'cosido',
        className,
      )}
      {...props}
    />
  );
}
export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-col gap-1.5 p-5', className)} {...props} />;
}
export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  // eslint-disable-next-line jsx-a11y/heading-has-content -- se cierra vía `{...props}` (incluye `children`); el linter no ve texto a través de un spread.
  return <h3 className={cn('title-cond text-xl', className)} {...props} />;
}
export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex flex-1 flex-col gap-1 p-5 pt-0', className)} {...props} />;
}
export function CardFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('flex items-center gap-2 p-5 pt-0', className)} {...props} />;
}
