import type { ReactNode } from 'react';
import { BRAND } from '@fa/shared';

interface AuthCardProps {
  /** Id del titular (para `aria-labelledby` del formulario). */
  titleId: string;
  children: ReactNode;
}

/** Marco de las pantallas públicas (login, recuperar contraseña): lino liso y tarjeta cosida. */
export function AuthCard({ titleId, children }: AuthCardProps) {
  return (
    <div className="flex min-h-dvh items-center justify-center tx-blanca px-4 py-8">
      <div className="cosido w-full max-w-sm rounded-lg border border-border bg-white p-6 shadow-sticker">
        <img src="/logo.svg" alt="" width="240" height="110" className="mx-auto h-16 w-auto" />
        <h1 id={titleId} className="title-cond mt-4 text-center text-3xl">
          {BRAND.name}
        </h1>
        <p className="text-center font-display text-lg font-bold uppercase tracking-widest text-blue-d">Panel de administración</p>
        {children}
      </div>
    </div>
  );
}
