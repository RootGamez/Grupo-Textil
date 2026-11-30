import { useState } from 'react';
import { Plus } from 'lucide-react';
import { SUGGESTED_OPTION_GROUPS, optionGroupSchema, type ServiceOptionGroup } from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { servicesApi } from '../../lib/catalogApi';
import { parseWith } from '../../lib/zodForm';
import { toastSuccess } from '../../store/toastStore';
import { Button } from '../ui/Button';
import { Section } from '../ui/Section';
import { OptionGroupCard } from './OptionGroupCard';

interface OptionGroupsSectionProps {
  serviceId: number;
  groups: readonly ServiceOptionGroup[];
  onChanged: () => void;
}

/**
 * Opciones del servicio. Cada grupo ("Técnica", "Tamaño", "Ubicación"…) tiene opciones con un
 * recargo por unidad que se suma al precio de la escala.
 */
export function OptionGroupsSection({ serviceId, groups, onChanged }: OptionGroupsSectionProps) {
  const [error, setError] = useState<string | null>(null);
  const { mutate, loading } = useMutation((name: string) =>
    servicesApi.addOptionGroup(serviceId, { name, selection: 'single', isRequired: false, displayOrder: groups.length }),
  );
  const used = new Set(groups.map((g) => g.name.toLowerCase()));

  async function handleAdd(name: string) {
    const parsed = parseWith(optionGroupSchema, { name });
    if (!parsed.ok) {
      setError(Object.values(parsed.errors)[0] ?? 'Revisa el nombre');
      return;
    }
    setError(null);
    if ((await mutate(parsed.data.name)) !== undefined) {
      toastSuccess('Grupo agregado');
      onChanged();
    }
  }

  return (
    <Section
      title="Opciones y recargos"
      description="Lo que se puede elegir al vender el servicio. El precio por unidad = escala + recargos de las opciones elegidas."
    >
      {groups.length === 0 && <p className="text-sm text-text-muted">Aún no hay opciones. Agrega un grupo para empezar.</p>}
      <div className="flex flex-col gap-3">
        {[...groups]
          .sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id)
          .map((group) => (
            <OptionGroupCard key={`${group.id}-${group.name}-${group.selection}-${group.isRequired}-${group.options.length}`} group={group} onChanged={onChanged} />
          ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {SUGGESTED_OPTION_GROUPS.filter((name) => !used.has(name.toLowerCase())).map((name) => (
          <Button key={name} variant="success-outline" size="sm" loading={loading} onClick={() => void handleAdd(name)}>
            <Plus aria-hidden="true" />
            Grupo “{name}”
          </Button>
        ))}
        <Button variant="success-outline" size="sm" loading={loading} onClick={() => void handleAdd(`Grupo ${groups.length + 1}`)}>
          <Plus aria-hidden="true" />
          Otro grupo
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {error}
        </p>
      )}
    </Section>
  );
}
