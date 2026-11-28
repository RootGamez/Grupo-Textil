"use client";

import { useState } from "react";
import { FabricSwatch } from "@/components/fabric/FabricSwatch";
import { mediaUrl } from "@/lib/api";
import { placeholderFabric } from "@/lib/catalogFilter";

interface ItemVisualProps {
  imageKey: string | null;
  alt: string;
  categoryId: number;
  /** Letra(s) grande(s) sobre el retazo cuando no hay foto. */
  className?: string;
}

/** Foto del ítem; sin foto (o si falla la carga) se muestra un retazo de tela de su categoría. */
export function ItemVisual({ imageKey, alt, categoryId, className = "" }: ItemVisualProps) {
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const showImage = imageKey !== null && failedKey !== imageKey;

  return (
    <div className={`cat-visual ${className}`.trim()}>
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- export estático: sin optimizador
        <img
          src={mediaUrl(imageKey)}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailedKey(imageKey)}
        />
      ) : (
        <FabricSwatch fabric={placeholderFabric(categoryId)} className="cat-swatch" />
      )}
    </div>
  );
}
