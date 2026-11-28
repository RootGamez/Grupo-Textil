/**
 * Estilo compartido de controles de texto: 48 px de alto y 16 px de letra (iOS no hace zoom al enfocar),
 * borde con contraste >= 3:1 y estados invalid/disabled.
 */
export const fieldClassName =
  'w-full min-h-12 rounded-md border-2 border-input bg-surface px-3.5 py-2.5 text-base text-text outline-none transition-colors placeholder:text-text-muted hover:border-navy/60 focus:border-blue focus:ring-3 focus:ring-blue/25 aria-invalid:border-destructive aria-invalid:focus:ring-destructive/25 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-input read-only:bg-muted';
