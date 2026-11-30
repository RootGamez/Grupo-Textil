import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { serviceSchema } from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { servicesApi } from '../../lib/catalogApi';
import { firstError, parseWith, type FieldErrors } from '../../lib/zodForm';
import { toastSuccess } from '../../store/toastStore';
import { Button } from '../ui/Button';
import { PageHeader } from '../ui/PageHeader';
import { Section } from '../ui/Section';
import { ItemBasicsFields, basicsPayload, emptyBasics, type ItemBasics } from './ItemBasicsFields';
import { TierEditor } from './TierEditor';
import { draftsError, tiersFromDrafts, type TierDraft } from './tierDrafts';

/** Alta de servicio: datos y escalas. Las opciones con recargo y las fotos se agregan al guardar. */
export function NewServiceForm() {
  const navigate = useNavigate();
  const [basics, setBasics] = useState<ItemBasics>(emptyBasics);
  const [autoSlug, setAutoSlug] = useState(true);
  const [drafts, setDrafts] = useState<TierDraft[]>([]);
  const [errors, setErrors] = useState<FieldErrors>({});
  const { mutate, loading } = useMutation((body: Parameters<typeof servicesApi.create>[0]) => servicesApi.create(body));
  const tiersProblem = draftsError(drafts);

  async function handleSubmit() {
    const tiers = tiersFromDrafts(drafts);
    const parsed = parseWith(serviceSchema, {
      ...basicsPayload(basics, { includeSlug: false }),
      ...(tiers.length > 0 ? { tiers } : {}),
    });
    if (!parsed.ok || tiersProblem) {
      setErrors(parsed.ok ? {} : parsed.errors);
      return;
    }
    setErrors({});
    const created = await mutate(parsed.data);
    if (created) {
      toastSuccess('Servicio creado. Ahora agrega sus opciones y fotos.');
      navigate(`/catalogo/servicios/${created.id}`, { replace: true });
    }
  }

  const summary = firstError(errors);
  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Nuevo servicio" backTo={{ to: '/catalogo/servicios', label: 'Servicios' }} />
      <Section title="Datos">
        <ItemBasicsFields kind="service" value={basics} onChange={setBasics} errors={errors} autoSlug={autoSlug} onAutoSlugChange={setAutoSlug} />
      </Section>
      <Section title="Precios" description="Precio por unidad según la cantidad. Las opciones con recargo se suman a este precio.">
        <TierEditor drafts={drafts} onChange={setDrafts} />
      </Section>
      {summary && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {summary}
        </p>
      )}
      <div className="flex justify-end">
        <Button variant="success" size="lg" loading={loading} disabled={Boolean(tiersProblem)} onClick={() => void handleSubmit()}>
          Crear servicio
        </Button>
      </div>
    </div>
  );
}
