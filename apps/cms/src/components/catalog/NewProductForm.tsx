import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { productSchema, type VariantMatrixInput } from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { productsApi } from '../../lib/catalogApi';
import { firstError, parseWith, type FieldErrors } from '../../lib/zodForm';
import { toastSuccess } from '../../store/toastStore';
import { Button } from '../ui/Button';
import { PageHeader } from '../ui/PageHeader';
import { Section } from '../ui/Section';
import { ItemBasicsFields, basicsPayload, emptyBasics, type ItemBasics } from './ItemBasicsFields';
import { TierEditor } from './TierEditor';
import { VariantMatrixBuilder } from './VariantMatrixBuilder';
import { draftsError, tiersFromDrafts, type TierDraft } from './tierDrafts';

/** Alta de producto en un solo paso: datos, escalas y matriz de variantes. Las fotos se suben después. */
export function NewProductForm() {
  const navigate = useNavigate();
  const [basics, setBasics] = useState<ItemBasics>(emptyBasics);
  const [autoSlug, setAutoSlug] = useState(true);
  const [drafts, setDrafts] = useState<TierDraft[]>([]);
  const [matrix, setMatrix] = useState<VariantMatrixInput>({ sizes: [], colors: [] });
  const [errors, setErrors] = useState<FieldErrors>({});
  const { mutate, loading } = useMutation((body: Parameters<typeof productsApi.create>[0]) => productsApi.create(body));
  const tiersProblem = draftsError(drafts);

  async function handleSubmit() {
    const tiers = tiersFromDrafts(drafts);
    const parsed = parseWith(productSchema, {
      ...basicsPayload(basics, { includeSlug: false }),
      ...(tiers.length > 0 ? { tiers } : {}),
      variants: matrix,
    });
    if (!parsed.ok || tiersProblem) {
      setErrors(parsed.ok ? {} : parsed.errors);
      return;
    }
    setErrors({});
    const created = await mutate(parsed.data);
    if (created) {
      toastSuccess('Producto creado. Ahora sube sus fotos.');
      navigate(`/catalogo/productos/${created.id}`, { replace: true });
    }
  }

  const summary = firstError(errors);
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Nuevo producto" backTo={{ to: '/catalogo/productos', label: 'Productos' }} />
      <Section title="Datos">
        <ItemBasicsFields kind="product" value={basics} onChange={setBasics} errors={errors} autoSlug={autoSlug} onAutoSlugChange={setAutoSlug} />
      </Section>
      <Section title="Precios" description="Opcional: sin escalas el producto sale como “A consultar”. La escala desde 1 es el precio por menor.">
        <TierEditor drafts={drafts} onChange={setDrafts} />
      </Section>
      <Section title="Tallas y colores" description="Sin tallas ni colores se crea una sola variante “Única”.">
        <VariantMatrixBuilder value={matrix} onChange={setMatrix} />
      </Section>
      {summary && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {summary}
        </p>
      )}
      <div className="flex justify-end">
        <Button variant="success" size="lg" loading={loading} disabled={Boolean(tiersProblem)} onClick={() => void handleSubmit()}>
          Crear producto
        </Button>
      </div>
    </div>
  );
}
