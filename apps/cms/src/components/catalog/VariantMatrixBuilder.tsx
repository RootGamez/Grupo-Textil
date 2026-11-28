import { compareSizes, variantLabel, type VariantMatrixInput } from '@fa/shared';
import { ChipListInput } from './ChipListInput';

const SIZE_SUGGESTIONS = ['S', 'M', 'L', 'XL', 'XXL'] as const;
const KIDS_SIZES = ['2', '4', '6', '8', '10', '12', '14', '16'] as const;
const COLOR_SUGGESTIONS = ['Blanco', 'Negro', 'Azul', 'Rojo', 'Gris'] as const;

/** Combinaciones talla × color que generaría la matriz (vacío en un eje = "única"). */
export function matrixPreview(matrix: VariantMatrixInput): string[] {
  const sizes = matrix.sizes.length > 0 ? [...matrix.sizes].sort(compareSizes) : [''];
  const colors = matrix.colors.length > 0 ? matrix.colors : [''];
  return sizes.flatMap((size) => colors.map((color) => variantLabel({ size, color }) || 'Única'));
}

interface VariantMatrixBuilderProps {
  value: VariantMatrixInput;
  onChange: (next: VariantMatrixInput) => void;
}

/** Arma la matriz talla × color. Sin tallas ni colores el producto tiene una sola variante "Única". */
export function VariantMatrixBuilder({ value, onChange }: VariantMatrixBuilderProps) {
  const combinations = matrixPreview(value);
  return (
    <div className="flex flex-col gap-4">
      <ChipListInput
        label="Tallas"
        values={value.sizes}
        onChange={(sizes) => onChange({ ...value, sizes })}
        placeholder="Ej. M, 12, XL"
        suggestions={SIZE_SUGGESTIONS}
      />
      <button
        type="button"
        className="inline-flex min-h-11 w-fit items-center text-sm font-semibold text-blue-d hover:underline"
        onClick={() => onChange({ ...value, sizes: [...KIDS_SIZES] })}
      >
        Usar tallas de niño (2 a 16)
      </button>
      <ChipListInput
        label="Colores"
        values={value.colors}
        onChange={(colors) => onChange({ ...value, colors })}
        placeholder="Ej. Blanco, Azul marino"
        suggestions={COLOR_SUGGESTIONS}
      />
      <p className="text-sm text-text-muted" aria-live="polite">
        {combinations.length === 1 && combinations[0] === 'Única'
          ? 'Se creará una sola variante "Única" (sin tallas ni colores).'
          : `Se crearán ${combinations.length} variantes: ${combinations.slice(0, 6).join(', ')}${combinations.length > 6 ? '…' : ''}.`}
      </p>
    </div>
  );
}
