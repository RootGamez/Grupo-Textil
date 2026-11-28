"use client";

import { Cosido } from "@/components/fabric/Cosido";
import { WovenButton } from "@/components/fabric/WovenButton";

export function LoadingBlock({ label = "Cargando…" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="cat-skeleton-wrap">
      <span className="sr-only-fa">{label}</span>
      <div className="cat-skeleton" aria-hidden="true" />
      <div className="cat-skeleton" aria-hidden="true" />
      <div className="cat-skeleton" aria-hidden="true" />
    </div>
  );
}

interface MessageBlockProps {
  title: string;
  hint?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
}

/** Estado vacío / error con costura y una acción. */
export function MessageBlock({ title, hint, actionLabel, onAction, actionHref }: MessageBlockProps) {
  return (
    <Cosido className="cat-message" thread="hilo-navy">
      <h2 className="cat-message-title">{title}</h2>
      {hint && <p className="ayuda m-0">{hint}</p>}
      {actionLabel && actionHref && (
        <WovenButton href={actionHref} variant="denim" mini>
          {actionLabel}
        </WovenButton>
      )}
      {actionLabel && !actionHref && onAction && (
        <WovenButton onClick={onAction} variant="denim" mini>
          {actionLabel}
        </WovenButton>
      )}
    </Cosido>
  );
}
