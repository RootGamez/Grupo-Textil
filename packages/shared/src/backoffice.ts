/**
 * Esquemas Zod de la operación: caja por puesto, ventas (POS), pedidos con
 * abonos, inventario y gastos. Todo monto en céntimos enteros.
 *
 * Precios: el cliente SOLO manda el precio REAL cobrado (`unitPriceCents`,
 * opcional en producto/servicio = cobrar el de lista). El precio de lista lo
 * recalcula siempre la API con `estimateQuote` (escala por cantidad total).
 * `locationId` es opcional: un vendedor opera siempre en SU puesto (la API lo
 * fuerza); admin/owner deben indicarlo.
 */
import { z } from 'zod';
import { MAX_LINE_QUANTITY, quantitySchema } from './catalogSchemas';
import {
  NOTES_MAX,
  centsSchema,
  clientUuidSchema,
  idSchema,
  localDateSchema,
  optionalPhoneSchema,
  paymentMethodKeySchema,
  positiveCentsSchema,
  requiredSafeText,
  safeText,
} from './validation';
import { ORDER_STATUSES } from './types';

/** Método que la API asigna si la venta no trae uno. */
export const DEFAULT_PAYMENT_METHOD = 'efectivo';
export const LINES_MAX = 50;
const REASON_MAX = 200;
const LINE_NOTE_MAX = 140;
const CATEGORY_NAME_MAX = 60;
const DESCRIPTION_MAX = 200;

// ── Caja ────────────────────────────────────────────────────────────────────

export const openSessionSchema = z.object({
  locationId: idSchema.optional(),
  openingCashCents: centsSchema,
  notes: safeText(NOTES_MAX, 'notes').default(''),
});

/** Por defecto no se cuadra; con `reconcile=true` el efectivo contado es obligatorio. */
export const closeSessionSchema = z
  .object({
    reconcile: z.boolean().default(false),
    countedCashCents: centsSchema.optional(),
    notes: safeText(NOTES_MAX, 'notes').default(''),
  })
  .superRefine((data, ctx) => {
    if (data.reconcile && data.countedCashCents === undefined) {
      ctx.addIssue({ code: 'custom', path: ['countedCashCents'], message: 'cuenta el efectivo para cuadrar la caja' });
    }
    if (!data.reconcile && data.countedCashCents !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['countedCashCents'], message: 'countedCashCents solo aplica al cuadrar la caja' });
    }
  });

// ── Líneas (ventas y pedidos) ───────────────────────────────────────────────

const lineNote = safeText(LINE_NOTE_MAX, 'note').default('');

export const lineInputSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('product'),
    variantId: idSchema,
    quantity: quantitySchema,
    /** Precio real cobrado; si falta, el de lista. */
    unitPriceCents: centsSchema.optional(),
    note: lineNote,
  }),
  z.object({
    kind: z.literal('service'),
    serviceId: idSchema,
    optionIds: z.array(idSchema).max(20).default([]),
    quantity: quantitySchema,
    unitPriceCents: centsSchema.optional(),
    note: lineNote,
  }),
  z.object({
    kind: z.literal('custom'),
    description: requiredSafeText(DESCRIPTION_MAX, 'description'),
    quantity: quantitySchema,
    /** Sin precio de lista: lista = real. */
    unitPriceCents: centsSchema,
    note: lineNote,
  }),
]);

/** Una variante va en UNA línea (suma la cantidad): así el stock y la escala son claros. */
export const linesSchema = z
  .array(lineInputSchema)
  .min(1, 'agrega al menos una línea')
  .max(LINES_MAX, `máximo ${LINES_MAX} líneas`)
  .superRefine((lines, ctx) => {
    const seen = new Set<number>();
    lines.forEach((line, index) => {
      if (line.kind !== 'product') return;
      if (seen.has(line.variantId)) {
        ctx.addIssue({ code: 'custom', path: [index, 'variantId'], message: 'variante repetida: suma la cantidad en una línea' });
      }
      seen.add(line.variantId);
    });
  });

// ── Ventas ──────────────────────────────────────────────────────────────────

export const createSaleSchema = z.object({
  clientUuid: clientUuidSchema,
  locationId: idSchema.optional(),
  lines: linesSchema,
  paymentMethod: paymentMethodKeySchema.default(DEFAULT_PAYMENT_METHOD),
  /** Solo efectivo: lo que entregó el cliente (vuelto = recibido − total). */
  cashReceivedCents: centsSchema.optional(),
  customerId: idSchema.optional(),
  customerName: safeText(120, 'customerName').default(''),
  customerDocument: z
    .string()
    .trim()
    .refine((value) => value === '' || /^\d{8}$|^\d{11}$/.test(value), 'documento inválido (DNI de 8 o RUC de 11 dígitos)')
    .default(''),
  note: safeText(NOTES_MAX, 'note').default(''),
});

/** Anulación de venta o de abono: motivo obligatorio (auditoría). */
export const voidSchema = z.object({ reason: requiredSafeText(REASON_MAX, 'reason') });

// ── Pedidos ─────────────────────────────────────────────────────────────────

export const orderPaymentSchema = z.object({
  clientUuid: clientUuidSchema,
  amountCents: positiveCentsSchema,
  paymentMethod: paymentMethodKeySchema,
  /** Puesto donde se cobra (admin); el vendedor cobra en el suyo. */
  locationId: idSchema.optional(),
  note: safeText(NOTES_MAX, 'note').default(''),
});

export const createOrderSchema = z.object({
  clientUuid: clientUuidSchema,
  locationId: idSchema.optional(),
  customerId: idSchema.optional(),
  customerName: requiredSafeText(120, 'customerName'),
  customerPhone: optionalPhoneSchema.default(''),
  quoteId: idSchema.optional(),
  lines: linesSchema,
  dueDate: localDateSchema.nullable().default(null),
  notes: safeText(NOTES_MAX, 'notes').default(''),
  /** Adelanto opcional, registrado como primer abono en el mismo batch. */
  initialPayment: orderPaymentSchema.omit({ locationId: true }).optional(),
});

/** Edición de cabecera de un pedido abierto. */
export const orderUpdateSchema = z
  .object({
    customerId: idSchema.nullable(),
    customerName: requiredSafeText(120, 'customerName'),
    customerPhone: optionalPhoneSchema,
    dueDate: localDateSchema.nullable(),
    notes: safeText(NOTES_MAX, 'notes'),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'no hay campos para actualizar');

/** Reemplazo completo de líneas de un pedido abierto (total ≥ lo ya abonado: API). */
export const replaceOrderLinesSchema = z.object({ lines: linesSchema });

/** Cambio de estado; las transiciones válidas las decide `canTransitionOrder`. */
export const orderStatusSchema = z
  .object({
    status: z.enum(ORDER_STATUSES),
    reason: safeText(REASON_MAX, 'reason').optional(),
  })
  .refine((data) => data.status !== 'cancelled' || (data.reason ?? '').length > 0, {
    message: 'indica el motivo de la cancelación',
    path: ['reason'],
  });

// ── Inventario ──────────────────────────────────────────────────────────────

const uniqueVariants = <T extends { variantId: number }>(items: T[], ctx: z.RefinementCtx): void => {
  const seen = new Set<number>();
  items.forEach((item, index) => {
    if (seen.has(item.variantId)) {
      ctx.addIssue({ code: 'custom', path: [index, 'variantId'], message: 'variante repetida' });
    }
    seen.add(item.variantId);
  });
};

const stockItemsSchema = z
  .array(z.object({ variantId: idSchema, quantity: quantitySchema }))
  .min(1, 'agrega al menos una variante')
  .max(200, 'máximo 200 variantes por operación')
  .superRefine(uniqueVariants);

/** Ingreso de producción al stock de un puesto. */
export const productionSchema = z.object({
  locationId: idSchema,
  items: stockItemsSchema,
  note: safeText(NOTES_MAX, 'note').default(''),
});

/** Traslado inmediato: transfer_out + transfer_in en el mismo batch, mismo transfer_id. */
export const transferSchema = z
  .object({
    fromLocationId: idSchema,
    toLocationId: idSchema,
    items: stockItemsSchema,
    note: safeText(NOTES_MAX, 'note').default(''),
  })
  .refine((data) => data.fromLocationId !== data.toLocationId, {
    message: 'el puesto de destino debe ser distinto al de origen',
    path: ['toLocationId'],
  });

/** Conteo físico: la API calcula delta = contado − sistema (`adjustmentDelta`) y omite los 0. */
export const adjustmentSchema = z.object({
  locationId: idSchema,
  items: z
    .array(
      z.object({
        variantId: idSchema,
        countedQty: z.number().int().min(0, 'el conteo no puede ser negativo').max(MAX_LINE_QUANTITY * 10),
      }),
    )
    .min(1, 'agrega al menos una variante')
    .max(500, 'máximo 500 variantes por conteo')
    .superRefine(uniqueVariants),
  note: requiredSafeText(NOTES_MAX, 'note'),
});

/** Devolución de un cliente (vuelve al stock del puesto). */
export const returnSchema = z.object({
  locationId: idSchema,
  variantId: idSchema,
  quantity: quantitySchema,
  saleId: idSchema.optional(),
  note: requiredSafeText(NOTES_MAX, 'note'),
});

// ── Gastos ──────────────────────────────────────────────────────────────────

export const expenseSchema = z.object({
  date: localDateSchema,
  amountCents: positiveCentsSchema,
  categoryId: idSchema,
  /** null = gasto general del negocio. */
  locationId: idSchema.nullable().default(null),
  description: safeText(DESCRIPTION_MAX, 'description').default(''),
  paymentMethod: paymentMethodKeySchema,
  /** Sale del efectivo de la caja abierta del puesto (descuenta del esperado). */
  paidFromRegister: z.boolean().default(false),
});

/** PATCH de gasto: sin defaults (pisarían lo guardado). */
export const expenseUpdateSchema = z
  .object({
    date: localDateSchema,
    amountCents: positiveCentsSchema,
    categoryId: idSchema,
    locationId: idSchema.nullable(),
    description: safeText(DESCRIPTION_MAX, 'description'),
    paymentMethod: paymentMethodKeySchema,
    paidFromRegister: z.boolean(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'no hay campos para actualizar');

export const expenseCategorySchema = z.object({
  name: requiredSafeText(CATEGORY_NAME_MAX, 'name'),
  parentId: idSchema.nullable().optional(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'color inválido, se espera #RRGGBB')
    .nullable()
    .optional(),
  isActive: z.boolean().optional(),
});

export const expenseCategoryUpdateSchema = expenseCategorySchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'no hay campos para actualizar');

export type OpenSessionInput = z.infer<typeof openSessionSchema>;
export type CloseSessionInput = z.infer<typeof closeSessionSchema>;
export type LineInput = z.infer<typeof lineInputSchema>;
export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type VoidInput = z.infer<typeof voidSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type OrderUpdateInput = z.infer<typeof orderUpdateSchema>;
export type ReplaceOrderLinesInput = z.infer<typeof replaceOrderLinesSchema>;
export type OrderStatusInput = z.infer<typeof orderStatusSchema>;
export type OrderPaymentInput = z.infer<typeof orderPaymentSchema>;
export type ProductionInput = z.infer<typeof productionSchema>;
export type TransferInput = z.infer<typeof transferSchema>;
export type AdjustmentInput = z.infer<typeof adjustmentSchema>;
export type ReturnInput = z.infer<typeof returnSchema>;
export type ExpenseInput = z.infer<typeof expenseSchema>;
export type ExpenseUpdateInput = z.infer<typeof expenseUpdateSchema>;
export type ExpenseCategoryInput = z.infer<typeof expenseCategorySchema>;
export type ExpenseCategoryUpdateInput = z.infer<typeof expenseCategoryUpdateSchema>;
