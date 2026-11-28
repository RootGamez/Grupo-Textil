import { useState } from 'react';
import {
  categorySchema,
  categoryUpdateSchema,
  slugify,
  type CategoryInput,
  type CategoryKind,
  type CategoryUpdateInput,
} from '@fa/shared';
import { useMutation } from '../../hooks/useMutation';
import { categoriesApi, type CategoryWithCount } from '../../lib/catalogApi';
import { fieldError, parseWith, type FieldErrors } from '../../lib/zodForm';
import { toastSuccess } from '../../store/toastStore';
import { FormDialog } from '../ui/FormDialog';
import { TextAreaField, TextField } from '../ui/FormField';
import { NumberField } from '../ui/NumberField';
import { SwitchField } from '../ui/Switch';

interface CategoryFormDialogProps {
  /** `null` = categoría nueva del tipo `kind`. */
  category: CategoryWithCount | null;
  kind: CategoryKind;
  onClose: () => void;
  onSaved: () => void;
}

/** Alta/edición de categoría. El tipo (producto/servicio) no se cambia después de crearla. */
export function CategoryFormDialog({ category, kind, onClose, onSaved }: CategoryFormDialogProps) {
  const [name, setName] = useState(category?.name ?? '');
  const [slug, setSlug] = useState(category?.slug ?? '');
  const [slugTouched, setSlugTouched] = useState(Boolean(category));
  const [description, setDescription] = useState(category?.description ?? '');
  const [displayOrder, setDisplayOrder] = useState<number | null>(category?.displayOrder ?? 0);
  const [isActive, setIsActive] = useState(category?.isActive ?? true);
  const [errors, setErrors] = useState<FieldErrors>({});

  const { mutate, loading } = useMutation((payload: CategoryInput | CategoryUpdateInput) =>
    category
      ? categoriesApi.update(category.id, payload as CategoryUpdateInput)
      : categoriesApi.create(payload as CategoryInput),
  );

  async function handleSubmit() {
    const base = { slug, name, description, displayOrder: displayOrder ?? 0, isActive };
    const parsed = category ? parseWith(categoryUpdateSchema, base) : parseWith(categorySchema, { ...base, kind });
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    const result = await mutate(parsed.data);
    if (result !== undefined) {
      toastSuccess(category ? 'Categoría actualizada' : 'Categoría creada');
      onSaved();
      onClose();
    }
  }

  return (
    <FormDialog
      open
      title={category ? 'Editar categoría' : kind === 'product' ? 'Nueva categoría de productos' : 'Nueva categoría de servicios'}
      submitLabel={category ? 'Guardar cambios' : 'Crear categoría'}
      saving={loading}
      onSubmit={handleSubmit}
      onClose={onClose}
    >
      <TextField
        id="cat-name"
        label="Nombre"
        required
        value={name}
        error={fieldError(errors, 'name')}
        onChange={(e) => {
          setName(e.target.value);
          if (!slugTouched) setSlug(slugify(e.target.value));
        }}
      />
      <TextField
        id="cat-slug"
        label="Identificador (slug)"
        value={slug}
        hint="Es parte del enlace público. Minúsculas y guiones."
        error={fieldError(errors, 'slug')}
        onChange={(e) => {
          setSlugTouched(true);
          setSlug(e.target.value);
        }}
      />
      <TextAreaField
        id="cat-description"
        label="Descripción"
        rows={3}
        value={description}
        error={fieldError(errors, 'description')}
        onChange={(e) => setDescription(e.target.value)}
      />
      <NumberField
        id="cat-order"
        label="Orden en la web"
        inputMode="numeric"
        min={0}
        value={displayOrder}
        onValueChange={setDisplayOrder}
        hint="Las categorías con número menor salen primero."
      />
      <SwitchField label="Visible" description="Si la desactivas, deja de mostrarse en la web." checked={isActive} onCheckedChange={setIsActive} />
    </FormDialog>
  );
}
