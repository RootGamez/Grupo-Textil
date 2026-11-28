import { useState } from 'react';
import { variantMatrixSchema, type ProductVariant, type VariantMatrixInput } from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { productsApi, type VariantMatrixResult } from '../../lib/catalogApi';
import { parseWith } from '../../lib/zodForm';
import { toastSuccess } from '../../store/toastStore';
import { Button } from '../ui/Button';
import { Section } from '../ui/Section';
import { VariantList } from './VariantList';
import { VariantMatrixBuilder } from './VariantMatrixBuilder';

interface VariantsSectionProps {
  productId: number;
  variants: readonly ProductVariant[];
  onSaved: () => void;
}

const EMPTY_MATRIX: VariantMatrixInput = { sizes: [], colors: [] };

/** Variantes (talla × color) de un producto existente: lista editable y generador de nuevas combinaciones. */
export function VariantsSection({ productId, variants, onSaved }: VariantsSectionProps) {
  const [matrix, setMatrix] = useState<VariantMatrixInput>(EMPTY_MATRIX);
  const [error, setError] = useState<string | null>(null);
  const { mutate, loading } = useMutation((input: VariantMatrixInput) => productsApi.addVariants(productId, input));
  const isEmpty = matrix.sizes.length === 0 && matrix.colors.length === 0;

  async function handleAdd() {
    const parsed = parseWith(variantMatrixSchema, matrix);
    if (!parsed.ok) {
      setError(Object.values(parsed.errors)[0] ?? 'Revisa las tallas y colores');
      return;
    }
    setError(null);
    const result = await mutate(parsed.data);
    if (result === undefined) return;
    const created = 'created' in result ? (result as VariantMatrixResult).created : 1;
    toastSuccess(created === 0 ? 'Esas combinaciones ya existían' : `${created} variante${created === 1 ? '' : 's'} agregada${created === 1 ? '' : 's'}`);
    setMatrix(EMPTY_MATRIX);
    onSaved();
  }

  return (
    <Section
      title="Tallas y colores"
      description="Cada combinación talla × color es una variante con su propio stock. Las que ya se usaron no se borran: se desactivan."
    >
      <VariantList variants={variants} onSaved={onSaved} />
      <div className="flex flex-col gap-4 border-t border-dashed border-input pt-4">
        <h3 className="title-cond text-xl">Agregar combinaciones</h3>
        <VariantMatrixBuilder value={matrix} onChange={setMatrix} />
        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}
        <Button variant="secondary" className="self-start" loading={loading} disabled={isEmpty} onClick={() => void handleAdd()}>
          Agregar variantes
        </Button>
      </div>
    </Section>
  );
}
