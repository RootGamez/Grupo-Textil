import { Skeleton } from '../ui/Skeleton';

/** Esqueleto mientras se descarga el código de una página (lazy). */
export function PageFallback() {
  return (
    <div role="status" aria-label="Cargando" className="flex flex-col gap-3">
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-48 w-full" />
    </div>
  );
}
