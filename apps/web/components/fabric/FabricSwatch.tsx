import { fabricClass } from "./fabrics";

interface FabricSwatchProps {
  fabric: string;
  className?: string;
}

/** Retazo de tela decorativo con borde picado arriba y abajo. */
export function FabricSwatch({ fabric, className = "" }: FabricSwatchProps) {
  return <i aria-hidden="true" className={`${fabricClass(fabric)} picado-tb ${className}`.trim()} />;
}
