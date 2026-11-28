import { slugify, type CategoryKind } from '@fa/shared';
import { useCategories } from '../../hooks/useCmsData';
import type { FieldErrors } from '../../lib/zodForm';
import { fieldError } from '../../lib/zodForm';
import { TextAreaField, TextField } from '../ui/FormField';
import { NumberField } from '../ui/NumberField';
import { Select } from '../ui/Select';
import { SwitchField } from '../ui/Switch';

/** Datos comunes de producto y servicio (la forma de `productUpdateSchema` / `serviceUpdateSchema`). */
export interface ItemBasics {
  categoryId: number | null;
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
  isFeatured: boolean;
  showPriceOnWeb: boolean;
  displayOrder: number | null;
}

export const emptyBasics: ItemBasics = {
  categoryId: null,
  name: '',
  slug: '',
  description: '',
  isActive: true,
  isFeatured: false,
  showPriceOnWeb: true,
  displayOrder: 0,
};

export function basicsFromItem(item: Omit<ItemBasics, 'displayOrder' | 'categoryId'> & { categoryId: number; displayOrder: number }): ItemBasics {
  return {
    categoryId: item.categoryId,
    name: item.name,
    slug: item.slug,
    description: item.description,
    isActive: item.isActive,
    isFeatured: item.isFeatured,
    showPriceOnWeb: item.showPriceOnWeb,
    displayOrder: item.displayOrder,
  };
}

/** Cuerpo listo para validar con los esquemas compartidos (el slug vacío lo genera la API en el alta). */
export function basicsPayload(basics: ItemBasics, options: { includeSlug: boolean }) {
  return {
    categoryId: basics.categoryId ?? 0,
    name: basics.name,
    ...(options.includeSlug || basics.slug ? { slug: basics.slug || slugify(basics.name) } : {}),
    description: basics.description,
    isActive: basics.isActive,
    isFeatured: basics.isFeatured,
    showPriceOnWeb: basics.showPriceOnWeb,
    displayOrder: basics.displayOrder ?? 0,
  };
}

interface ItemBasicsFieldsProps {
  kind: CategoryKind;
  value: ItemBasics;
  onChange: (next: ItemBasics) => void;
  errors: FieldErrors;
  /** En el alta el slug se deriva del nombre mientras no se edite a mano. */
  autoSlug: boolean;
  onAutoSlugChange: (auto: boolean) => void;
}

/** Campos comunes del formulario de producto/servicio. */
export function ItemBasicsFields({ kind, value, onChange, errors, autoSlug, onAutoSlugChange }: ItemBasicsFieldsProps) {
  const { data: categories = [] } = useCategories(kind);
  const options = categories
    .filter((c) => c.isActive || c.id === value.categoryId)
    .map((c) => ({ value: String(c.id), label: c.name }));
  const patch = (partial: Partial<ItemBasics>) => onChange({ ...value, ...partial });

  return (
    <div className="flex flex-col gap-4">
      <TextField
        id="item-name"
        label="Nombre"
        required
        value={value.name}
        error={fieldError(errors, 'name')}
        onChange={(e) => patch({ name: e.target.value, ...(autoSlug ? { slug: slugify(e.target.value) } : {}) })}
      />
      <Select
        id="item-category"
        label="Categoría"
        required
        value={value.categoryId === null ? '' : String(value.categoryId)}
        onValueChange={(v) => patch({ categoryId: v === '' ? null : Number(v) })}
        options={options}
        placeholder={options.length === 0 ? 'Crea primero una categoría' : 'Elige una categoría'}
        error={fieldError(errors, 'categoryId')}
      />
      <TextField
        id="item-slug"
        label="Enlace (slug)"
        value={value.slug}
        hint="Parte del enlace público. Se genera solo desde el nombre."
        error={fieldError(errors, 'slug')}
        onChange={(e) => {
          onAutoSlugChange(false);
          patch({ slug: e.target.value });
        }}
      />
      <TextAreaField
        id="item-description"
        label="Descripción"
        rows={4}
        value={value.description}
        error={fieldError(errors, 'description')}
        onChange={(e) => patch({ description: e.target.value })}
      />
      <NumberField
        id="item-order"
        label="Orden en el catálogo"
        inputMode="numeric"
        min={0}
        value={value.displayOrder}
        onValueChange={(displayOrder) => patch({ displayOrder })}
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <SwitchField label="Activo" description="Visible y vendible." checked={value.isActive} onCheckedChange={(isActive) => patch({ isActive })} />
        <SwitchField label="Destacado" description="Sale primero en la web." checked={value.isFeatured} onCheckedChange={(isFeatured) => patch({ isFeatured })} />
        <SwitchField
          label="Precio en la web"
          description="Apagado: la web dice “precio a confirmar”."
          checked={value.showPriceOnWeb}
          onCheckedChange={(showPriceOnWeb) => patch({ showPriceOnWeb })}
        />
      </div>
    </div>
  );
}
