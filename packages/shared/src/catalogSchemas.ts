/**
 * Esquemas Zod del catálogo (CMS) y de la web pública (cotización, eventos).
 * Las escalas reusan `tiersError` de pricing.ts: una sola regla para Zod,
 * API y CMS.
 */
import { z } from 'zod';
import { tiersError } from './pricing';
import { CATEGORY_KINDS, EVENT_TYPES, OPTION_SELECTIONS, QUOTE_STATUSES } from './types';
import {
  DESCRIPTION_MAX,
  NAME_MAX,
  NOTES_MAX,
  centsSchema,
  idSchema,
  optionalPhoneSchema,
  positiveCentsSchema,
  requiredSafeText,
  safeText,
  slugSchema,
} from './validation';

/** Tope de cantidad por línea (cotización/venta/pedido): cubre pedidos grandes por mayor. */
export const MAX_LINE_QUANTITY = 10_000;
export const QUOTE_LINES_MAX = 30;
const VARIANT_MATRIX_MAX = 20;
const LABEL_MAX = 40;

const displayOrderSchema = z.number().int().min(0);
export const quantitySchema = z
  .number()
  .int('la cantidad debe ser entera')
  .min(1, 'la cantidad debe ser mayor a 0')
  .max(MAX_LINE_QUANTITY, `la cantidad no puede superar ${MAX_LINE_QUANTITY}`);

const noEmptyPatch = <T extends z.ZodRawShape>(shape: T) =>
  z
    .object(shape)
    .partial()
    .refine((data) => Object.keys(data).length > 0, 'no hay campos para actualizar');

// ── Categorías ──────────────────────────────────────────────────────────────

const categoryFields = {
  slug: slugSchema,
  name: requiredSafeText(NAME_MAX, 'name'),
  description: safeText(DESCRIPTION_MAX, 'description'),
  displayOrder: displayOrderSchema,
  isActive: z.boolean(),
};

export const categorySchema = z.object({
  kind: z.enum(CATEGORY_KINDS),
  ...categoryFields,
  description: categoryFields.description.default(''),
  displayOrder: displayOrderSchema.default(0),
  isActive: z.boolean().default(true),
});

/** `kind` no se edita: cambiarlo dejaría productos en una categoría de servicios. */
export const categoryUpdateSchema = noEmptyPatch(categoryFields);

// ── Escalas ─────────────────────────────────────────────────────────────────

export const priceTierSchema = z.object({
  minQty: z.number().int().min(1, 'la cantidad mínima debe ser ≥ 1'),
  unitPriceCents: positiveCentsSchema,
});

/** Set completo de escalas (PUT reemplaza todas). [] = sin precio ("A consultar"). */
export const priceTiersSchema = z.array(priceTierSchema).superRefine((tiers, ctx) => {
  const error = tiersError(tiers);
  if (error) ctx.addIssue({ code: 'custom', message: error });
});

// ── Productos y variantes ───────────────────────────────────────────────────

const variantFields = {
  size: safeText(LABEL_MAX, 'size'),
  color: safeText(LABEL_MAX, 'color'),
  sku: safeText(LABEL_MAX, 'sku')
    .transform((value) => (value === '' ? null : value))
    .nullable(),
  isActive: z.boolean(),
  displayOrder: displayOrderSchema,
};

export const variantSchema = z.object({
  size: variantFields.size.default(''),
  color: variantFields.color.default(''),
  sku: variantFields.sku.default(null),
  isActive: z.boolean().default(true),
  displayOrder: displayOrderSchema.default(0),
});

export const variantUpdateSchema = noEmptyPatch(variantFields);

const uniqueLabels = (label: string) =>
  z
    .array(safeText(LABEL_MAX, label))
    .max(VARIANT_MATRIX_MAX, `máximo ${VARIANT_MATRIX_MAX} valores`)
    .refine((values) => new Set(values.map((v) => v.toLowerCase())).size === values.length, `${label} repetido`);

/** Genera variantes talla × color de una vez (las existentes se omiten). [] = "única". */
export const variantMatrixSchema = z.object({
  sizes: uniqueLabels('size'),
  colors: uniqueLabels('color'),
});

const catalogItemFields = {
  categoryId: idSchema,
  slug: slugSchema,
  name: requiredSafeText(NAME_MAX, 'name'),
  description: safeText(DESCRIPTION_MAX, 'description'),
  isActive: z.boolean(),
  isFeatured: z.boolean(),
  showPriceOnWeb: z.boolean(),
  displayOrder: displayOrderSchema,
};

const catalogItemCreate = {
  ...catalogItemFields,
  /** Si se omite, la API lo genera con `slugify(name)`. */
  slug: slugSchema.optional(),
  description: catalogItemFields.description.default(''),
  isActive: z.boolean().default(true),
  isFeatured: z.boolean().default(false),
  showPriceOnWeb: z.boolean().default(true),
  displayOrder: displayOrderSchema.default(0),
  tiers: priceTiersSchema.optional(),
};

/** Alta de producto; opcionalmente con escalas y matriz de variantes en el mismo batch. */
export const productSchema = z.object({ ...catalogItemCreate, variants: variantMatrixSchema.optional() });

/** Edición de datos del producto (escalas y variantes van por sus endpoints). */
export const productUpdateSchema = noEmptyPatch(catalogItemFields);

// ── Servicios ───────────────────────────────────────────────────────────────

export const serviceSchema = z.object(catalogItemCreate);
export const serviceUpdateSchema = noEmptyPatch(catalogItemFields);

const optionGroupFields = {
  name: requiredSafeText(LABEL_MAX, 'name'),
  selection: z.enum(OPTION_SELECTIONS),
  isRequired: z.boolean(),
  displayOrder: displayOrderSchema,
};

export const optionGroupSchema = z.object({
  ...optionGroupFields,
  selection: optionGroupFields.selection.default('single'),
  isRequired: z.boolean().default(false),
  displayOrder: displayOrderSchema.default(0),
});

export const optionGroupUpdateSchema = noEmptyPatch(optionGroupFields);

const serviceOptionFields = {
  label: requiredSafeText(NAME_MAX, 'label'),
  surchargeCents: centsSchema,
  displayOrder: displayOrderSchema,
  isActive: z.boolean(),
};

export const serviceOptionSchema = z.object({
  ...serviceOptionFields,
  surchargeCents: centsSchema.default(0),
  displayOrder: displayOrderSchema.default(0),
  isActive: z.boolean().default(true),
});

export const serviceOptionUpdateSchema = noEmptyPatch(serviceOptionFields);

// ── Telas ───────────────────────────────────────────────────────────────────

const fabricFields = {
  name: requiredSafeText(NAME_MAX, 'name'),
  weightLabel: safeText(LABEL_MAX, 'weightLabel'),
  description: safeText(DESCRIPTION_MAX, 'description'),
  displayOrder: displayOrderSchema,
  isActive: z.boolean(),
};

export const fabricSchema = z.object({
  ...fabricFields,
  weightLabel: fabricFields.weightLabel.default(''),
  description: fabricFields.description.default(''),
  displayOrder: displayOrderSchema.default(0),
  isActive: z.boolean().default(true),
});

export const fabricUpdateSchema = noEmptyPatch(fabricFields);

export const mediaOrderSchema = z.object({ displayOrder: displayOrderSchema });

// ── Web pública ─────────────────────────────────────────────────────────────

export const whatsappUpdateSchema = noEmptyPatch({
  phoneNumber: z.string().trim().regex(/^\d{8,15}$/, 'número inválido (solo dígitos, con código de país: 51…)'),
  messageTemplate: requiredSafeText(300, 'messageTemplate'),
});

export const registerEventSchema = z
  .object({
    productId: idSchema.optional(),
    serviceId: idSchema.optional(),
    type: z.enum(EVENT_TYPES),
  })
  .refine((data) => (data.productId === undefined) !== (data.serviceId === undefined), {
    message: 'indica productId o serviceId (solo uno)',
  });

/** Línea de cotización web: SOLO ids y cantidades; el precio lo calcula la API. */
export const quoteLineSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('product'),
    productId: idSchema,
    variantId: idSchema.optional(),
    quantity: quantitySchema,
  }),
  z.object({
    kind: z.literal('service'),
    serviceId: idSchema,
    optionIds: z.array(idSchema).max(20).default([]),
    quantity: quantitySchema,
  }),
]);

export const createQuoteSchema = z.object({
  customerName: safeText(NAME_MAX, 'customerName').default(''),
  phone: optionalPhoneSchema.default(''),
  note: safeText(NOTES_MAX, 'note').default(''),
  lines: z
    .array(quoteLineSchema)
    .min(1, 'agrega al menos un producto o servicio')
    .max(QUOTE_LINES_MAX, `máximo ${QUOTE_LINES_MAX} líneas por cotización`),
});

export const quoteStatusSchema = z.object({ status: z.enum(QUOTE_STATUSES) });

export type CategoryInput = z.infer<typeof categorySchema>;
export type CategoryUpdateInput = z.infer<typeof categoryUpdateSchema>;
export type PriceTiersInput = z.infer<typeof priceTiersSchema>;
export type VariantInput = z.infer<typeof variantSchema>;
export type VariantUpdateInput = z.infer<typeof variantUpdateSchema>;
export type VariantMatrixInput = z.infer<typeof variantMatrixSchema>;
export type ProductInput = z.infer<typeof productSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
export type ServiceInput = z.infer<typeof serviceSchema>;
export type ServiceUpdateInput = z.infer<typeof serviceUpdateSchema>;
export type OptionGroupInput = z.infer<typeof optionGroupSchema>;
export type OptionGroupUpdateInput = z.infer<typeof optionGroupUpdateSchema>;
export type ServiceOptionInput = z.infer<typeof serviceOptionSchema>;
export type ServiceOptionUpdateInput = z.infer<typeof serviceOptionUpdateSchema>;
export type FabricInput = z.infer<typeof fabricSchema>;
export type FabricUpdateInput = z.infer<typeof fabricUpdateSchema>;
export type WhatsappUpdateInput = z.infer<typeof whatsappUpdateSchema>;
export type RegisterEventInput = z.infer<typeof registerEventSchema>;
export type QuoteLineInputDto = z.infer<typeof quoteLineSchema>;
export type CreateQuoteInput = z.infer<typeof createQuoteSchema>;
