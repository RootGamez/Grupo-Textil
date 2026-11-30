import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * Botones de la "etiqueta tejida" con color semántico (ver docs/jerarquia-de-botones.md):
 *  · success  (verde)    → confirmar, guardar, agregar, cobrar, registrar pago
 *  · primary  (celeste)  → avanzar/navegar sin dinero ni confirmación (Ver, Siguiente, Buscar)
 *  · danger   (rojo)     → eliminar, anular, cancelar pedido
 *  · warning  (ámbar)    → reversible pero delicado (volver a pendiente, ajustes)
 *  · outline / ghost / link → neutro, baja jerarquía (Cancelar, Cerrar)
 *  · *-outline           → el mismo significado pero secundario (sin relleno)
 * Todos miden >= 44 px de alto. Solo UN botón relleno (success/primary/danger) por pantalla o diálogo.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm font-display font-extrabold uppercase tracking-wider transition-[transform,background-color,color] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue active:translate-y-px [&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: 'tejida cosido shadow-sticker',
        accent: 'tejida cosido shadow-sticker',
        secondary: 'denim cosido shadow-sticker',
        outline: 'border-2 border-navy bg-transparent text-navy hover:bg-navy hover:text-white',
        ghost: 'text-navy hover:bg-muted',
        link: 'text-blue-d underline-offset-4 hover:underline',
        success: 'tejida tono-success cosido shadow-sticker focus-visible:outline-success',
        warning: 'tejida tono-warning cosido shadow-sticker focus-visible:outline-warning-ink',
        danger: 'tejida tono-danger cosido shadow-sticker focus-visible:outline-destructive',
        'success-outline':
          'border-2 border-success bg-white text-success hover:bg-success-soft focus-visible:outline-success',
        'warning-outline':
          'border-2 border-warning-ink bg-white text-warning-ink hover:bg-warning-soft focus-visible:outline-warning-ink',
        'danger-outline':
          'border-2 border-destructive bg-white text-destructive hover:bg-destructive-soft focus-visible:outline-destructive',
      },
      size: {
        sm: 'min-h-11 px-4 text-base',
        md: 'min-h-12 px-5 text-lg',
        lg: 'min-h-14 px-7 text-xl',
        icon: 'size-11 text-base',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
);

export interface ButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'color'>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, disabled, type, children, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    const buttonType = asChild ? type : (type ?? 'button');
    return (
      <Comp
        ref={ref}
        type={buttonType}
        className={cn(buttonVariants({ variant, size, className }))}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {asChild ? (
          children
        ) : (
          <>
            {loading && <Loader2 className="animate-spin" aria-hidden="true" />}
            {children}
          </>
        )}
      </Comp>
    );
  },
);
Button.displayName = 'Button';

export { buttonVariants };
