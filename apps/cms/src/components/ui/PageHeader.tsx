import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { cn } from '../../lib/utils';

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  /** Botones/controles a la derecha (se apilan debajo del título en móvil). */
  actions?: ReactNode;
  /** Enlace "volver" sobre el título. */
  backTo?: { to: string; label: string };
  className?: string;
}

/** Encabezado de página: tarjeta blanca con costura, titular en Barlow Condensed. */
export function PageHeader({ title, description, actions, backTo, className }: PageHeaderProps) {
  return (
    <header
      className={cn(
        'cosido flex flex-col gap-3 rounded-lg border border-border bg-card p-4 shadow-sticker sm:flex-row sm:items-center sm:justify-between sm:p-5',
        className,
      )}
    >
      <div className="min-w-0">
        {backTo && (
          <Link
            to={backTo.to}
            className="mb-1 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-blue-d hover:underline"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            {backTo.label}
          </Link>
        )}
        <h1 className="title-cond text-3xl sm:text-4xl">{title}</h1>
        {description && <p className="mt-1 max-w-prose text-sm text-text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
