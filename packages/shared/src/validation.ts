/**
 * Esquemas Zod (v4) de request: primitivas compartidas + auth, usuarios,
 * puestos y clientes. Catálogo/web en `catalogSchemas.ts`; operación (caja,
 * ventas, pedidos, inventario, gastos) en `backoffice.ts`. La API valida con
 * estos esquemas y el CMS/web los reusan en formularios. Lo que exige leer la
 * DB (ej. "la categoría es de tipo service") lo valida la API.
 */
import { z } from 'zod';
import { SLUG_REGEX, SLUG_MAX } from './catalog';
import { EMAIL_MAX, FULL_NAME_MAX, PASSWORD_MAX, PASSWORD_MIN, PHONE_MAX } from './forms';
import { isValidLocalDate } from './localDate';
import { MAX_CENTS } from './money';
import { RECEIPT_SERIES_REGEX } from './receipt';
import { CUSTOMER_TYPES, LOCATION_KINDS, ROLES } from './types';

// ── Primitivas ──────────────────────────────────────────────────────────────

/** Caracteres de control y de dirección de texto (RLO/LRO…): texto que se ve distinto de lo guardado. */
// eslint-disable-next-line no-control-regex
export const UNSAFE_TEXT = /[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/;

/** Texto libre recortado, con tope y sin caracteres peligrosos ('' permitido). */
export const safeText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} no puede superar ${max} caracteres`)
    .refine((value) => !UNSAFE_TEXT.test(value), `${label} contiene caracteres no válidos`);

/** Igual que `safeText` pero no vacío. */
export const requiredSafeText = (max: number, label: string) =>
  safeText(max, label).refine((value) => value.length > 0, `${label} requerido`);

export const idSchema = z.number().int('id inválido').positive('id inválido');

/** Céntimos enteros ≥ 0 con tope sanitario (MAX_CENTS). */
export const centsSchema = z
  .number()
  .int('el monto debe estar en céntimos enteros')
  .min(0, 'el monto no puede ser negativo')
  .max(MAX_CENTS, 'el monto supera el máximo permitido');

export const positiveCentsSchema = centsSchema.min(1, 'el monto debe ser mayor a 0');

export const slugSchema = z
  .string()
  .max(SLUG_MAX, `slug no puede superar ${SLUG_MAX} caracteres`)
  .regex(SLUG_REGEX, 'slug inválido (minúsculas, números y guiones, con al menos una letra)');

export const localDateSchema = z.string().refine(isValidLocalDate, 'fecha inválida, se espera YYYY-MM-DD');

/** Clave de `payment_methods` (efectivo, yape…). La existencia la valida la API. */
export const paymentMethodKeySchema = z.string().regex(/^[a-z][a-z0-9_]{0,31}$/, 'método de pago inválido');

/** UUID generado en el cliente: idempotencia ante reintentos (UNIQUE en DB). */
export const clientUuidSchema = z.uuid('clientUuid inválido');

const PHONE_REGEX = /^\+?[0-9(][0-9\s().-]*$/;

/** Teléfono opcional ('' = sin teléfono). */
export const optionalPhoneSchema = z
  .string()
  .trim()
  .max(PHONE_MAX, 'teléfono demasiado largo')
  .refine((value) => value === '' || PHONE_REGEX.test(value), 'teléfono inválido');

export const NOTES_MAX = 500;
export const NAME_MAX = 120;
export const DESCRIPTION_MAX = 2000;

// ── Auth y usuarios ─────────────────────────────────────────────────────────

const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `la contraseña debe tener al menos ${PASSWORD_MIN} caracteres`)
  .max(PASSWORD_MAX, `la contraseña no puede superar ${PASSWORD_MAX} caracteres`);

const emailSchema = z.email('email inválido').max(EMAIL_MAX, 'email inválido');

const personNameSchema = requiredSafeText(FULL_NAME_MAX, 'name');

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'password requerido').max(PASSWORD_MAX, 'password inválido'),
});

const SELLER_NEEDS_LOCATION = 'un vendedor debe tener un puesto asignado';

export const createUserSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    name: personNameSchema,
    role: z.enum(ROLES),
    locationId: idSchema.nullable().default(null),
  })
  .refine((data) => data.role !== 'seller' || data.locationId !== null, {
    message: SELLER_NEEDS_LOCATION,
    path: ['locationId'],
  });

/**
 * PATCH de usuario. Solo se puede validar acá cuando rol y puesto llegan
 * juntos; "pasar a seller sin mandar puesto" lo revalida la API contra la fila.
 */
export const updateUserSchema = z
  .object({
    name: personNameSchema.optional(),
    role: z.enum(ROLES).optional(),
    locationId: idSchema.nullable().optional(),
    password: passwordSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => !(data.role === 'seller' && data.locationId === null), {
    message: SELLER_NEEDS_LOCATION,
    path: ['locationId'],
  });

export const updateProfileSchema = z.object({ name: personNameSchema });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'la contraseña actual es requerida').max(PASSWORD_MAX),
    newPassword: passwordSchema,
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'la nueva contraseña debe ser distinta de la actual',
    path: ['newPassword'],
  });

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'token requerido').max(200, 'token inválido'),
  newPassword: passwordSchema,
});

// ── Puestos ─────────────────────────────────────────────────────────────────

const locationFields = {
  slug: slugSchema,
  name: requiredSafeText(NAME_MAX, 'name'),
  kind: z.enum(LOCATION_KINDS),
  address: safeText(200, 'address'),
  phone: optionalPhoneSchema,
  receiptSeries: z.string().regex(RECEIPT_SERIES_REGEX, 'serie inválida (4 caracteres A-Z o 0-9, ej. NV01)'),
  displayOrder: z.number().int().min(0),
  isActive: z.boolean(),
};

export const locationSchema = z.object({
  ...locationFields,
  address: locationFields.address.default(''),
  phone: locationFields.phone.default(''),
  displayOrder: locationFields.displayOrder.default(0),
  isActive: locationFields.isActive.default(true),
});

/**
 * `receiptNextNumber` solo en edición: permite continuar el talonario de
 * papel. La API debe rechazar valores ≤ al último correlativo emitido.
 */
export const locationUpdateSchema = z
  .object({ ...locationFields, receiptNextNumber: z.number().int().min(1) })
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'no hay campos para actualizar');

// ── Clientes (CRM) ──────────────────────────────────────────────────────────

const customerFields = {
  name: requiredSafeText(NAME_MAX, 'name'),
  phone: optionalPhoneSchema,
  documentNumber: z
    .string()
    .trim()
    .refine((value) => value === '' || /^\d{8}$|^\d{11}$/.test(value), 'documento inválido (DNI de 8 o RUC de 11 dígitos)'),
  organization: safeText(NAME_MAX, 'organization'),
  type: z.enum(CUSTOMER_TYPES),
  notes: safeText(NOTES_MAX, 'notes'),
};

export const customerSchema = z.object({
  ...customerFields,
  phone: customerFields.phone.default(''),
  documentNumber: customerFields.documentNumber.default(''),
  organization: customerFields.organization.default(''),
  type: customerFields.type.default('persona'),
  notes: customerFields.notes.default(''),
});

export const customerUpdateSchema = z
  .object(customerFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'no hay campos para actualizar');

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type LocationInput = z.infer<typeof locationSchema>;
export type LocationUpdateInput = z.infer<typeof locationUpdateSchema>;
export type CustomerInput = z.infer<typeof customerSchema>;
export type CustomerUpdateInput = z.infer<typeof customerUpdateSchema>;
