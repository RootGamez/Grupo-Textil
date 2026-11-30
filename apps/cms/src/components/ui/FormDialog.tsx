import type { FormEvent, ReactNode } from 'react';
import { Button } from './Button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from './dialog';
import { cn } from '../../lib/utils';

interface FormDialogProps {
  open: boolean;
  title: string;
  description?: string;
  submitLabel: string;
  saving?: boolean;
  /** Mensaje general (p. ej. error de la API) bajo los campos. */
  error?: string | null;
  onSubmit: () => void;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}

/**
 * Diálogo de formulario: en el celular casi a pantalla completa con scroll interno,
 * botones grandes abajo. El envío por Enter funciona (es un `<form>`).
 */
export function FormDialog({
  open,
  title,
  description,
  submitLabel,
  saving,
  error,
  onSubmit,
  onClose,
  children,
  className,
}: FormDialogProps) {
  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !saving && onClose()}>
      <DialogContent
        className={cn('max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-lg grid-rows-[auto_minmax(0,1fr)] overflow-hidden p-0', className)}
        {...(description ? {} : { 'aria-describedby': undefined })}
      >
        <div className="border-b border-border px-5 py-4 pr-14">
          <DialogTitle className="title-cond text-2xl">{title}</DialogTitle>
          {description && <DialogDescription className="mt-1">{description}</DialogDescription>}
        </div>
        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-col">
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
            {children}
            {error && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {error}
              </p>
            )}
          </div>
          <div className="flex flex-col-reverse gap-2 border-t border-border px-5 py-3 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
            <Button type="submit" variant="success" loading={saving}>
              {submitLabel}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
