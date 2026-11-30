import { useState } from 'react';
import type { CategoryKind } from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { parseWith, type FieldErrors, type SchemaLike } from '../../lib/zodForm';
import { toastSuccess } from '../../store/toastStore';
import { Button } from '../ui/Button';
import { Section } from '../ui/Section';
import { ItemBasicsFields, basicsPayload, type ItemBasics } from './ItemBasicsFields';

interface ItemBasicsSectionProps<Body> {
  kind: CategoryKind;
  initial: ItemBasics;
  /** Esquema de edición compartido (`productUpdateSchema` / `serviceUpdateSchema`). */
  schema: SchemaLike<Body>;
  save: (body: Body) => Promise<unknown>;
  onSaved: () => void;
}

/** Datos básicos de un producto o servicio ya creado: guarda solo esta sección (PATCH). */
export function ItemBasicsSection<Body>({ kind, initial, schema, save, onSaved }: ItemBasicsSectionProps<Body>) {
  const [basics, setBasics] = useState(initial);
  const [autoSlug, setAutoSlug] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const { mutate, loading } = useMutation(save);

  async function handleSave() {
    const parsed = parseWith(schema, basicsPayload(basics, { includeSlug: true }));
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    if ((await mutate(parsed.data)) !== undefined) {
      toastSuccess('Datos guardados');
      onSaved();
    }
  }

  return (
    <Section title="Datos">
      <ItemBasicsFields kind={kind} value={basics} onChange={setBasics} errors={errors} autoSlug={autoSlug} onAutoSlugChange={setAutoSlug} />
      <Button variant="success" className="self-start" loading={loading} onClick={() => void handleSave()}>
        Guardar datos
      </Button>
    </Section>
  );
}
