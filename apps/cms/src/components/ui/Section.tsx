import type { ReactNode } from 'react';
import { Card } from './card';
import { cn } from '../../lib/utils';

interface SectionProps {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Bloque de formulario o listado dentro de una página: tarjeta con titular y contenido. */
export function Section({ title, description, actions, children, className }: SectionProps) {
  return (
    <Card className={cn('gap-4 p-4 sm:p-5', className)}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="title-cond text-2xl">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-text-muted">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </Card>
  );
}
