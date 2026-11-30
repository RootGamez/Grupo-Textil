import { useState } from 'react';
import { priceTiersSchema, type PriceTier } from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { parseWith } from '../../lib/zodForm';
import { toastSuccess } from '../../store/toastStore';
import { Button } from '../ui/Button';
import { Section } from '../ui/Section';
import { TierEditor } from './TierEditor';
import { draftsError, draftsFromTiers, tiersFromDrafts } from './tierDrafts';

interface TiersSectionProps {
  initialTiers: readonly PriceTier[];
  save: (tiers: PriceTier[]) => Promise<unknown>;
  onSaved: () => void;
  description: string;
  extraPerUnitCents?: number;
}

/** Escalas de un producto o servicio ya creado: reemplaza el set completo (PUT). */
export function TiersSection({ initialTiers, save, onSaved, description, extraPerUnitCents }: TiersSectionProps) {
  const [drafts, setDrafts] = useState(() => draftsFromTiers(initialTiers));
  const { mutate, loading } = useMutation(save);
  const error = draftsError(drafts);

  async function handleSave() {
    const parsed = parseWith(priceTiersSchema, tiersFromDrafts(drafts));
    if (error || !parsed.ok) return;
    if ((await mutate(parsed.data)) !== undefined) {
      toastSuccess(parsed.data.length === 0 ? 'Precios quitados: ahora dice "A consultar"' : 'Precios guardados');
      onSaved();
    }
  }

  return (
    <Section title="Precios" description={description}>
      <TierEditor drafts={drafts} onChange={setDrafts} extraPerUnitCents={extraPerUnitCents} />
      <Button variant="success" className="self-start" loading={loading} disabled={Boolean(error)} onClick={() => void handleSave()}>
        Guardar precios
      </Button>
    </Section>
  );
}
