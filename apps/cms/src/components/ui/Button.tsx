import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * Botones de la "etiqueta tejida" (propuesta D, versión calma):
 *  · primary / accent → etiqueta celeste de marca con costura clara (acción principal)
 *  · secondary        → etiqueta celeste suave con costura de marca
 *  · outline / ghost / link → sin costura, para acciones secundarias
 * Todos miden >= 44 px de alto (xs es solo para filas densas de escritorio).
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm font-display font-extrabold uppercase tracking-wider transition-[transform,background-color,color] disabled:pointer-events-none disabled:opacity-50 outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-blue active:translate-y-px [&_svg]:pointer-events-none [&_svg]:size-5 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: 'tejida cosido shadow-sticker',
        accent: 'tejida cosido shadow-sticker',
        secondary: 'denim cosido shadow-sticker',
        outline: 'border-2 border-navy bg-transparent text-navy hover:bg-navy hover:text-white',
        ghost: 'text-navy hover:bg-muted',
        link: 'text-blue-d underline-offset-4 hover:underline',
        danger: 'cosido hilo-claro bg-destructive text-destructive-foreground shadow-sticker hover:bg-sky-strong',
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
