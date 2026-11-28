/**
 * Del carrito a los cuerpos de POST /sales y POST /orders. El cliente solo
 * manda el precio REAL cuando difiere de la lista (o la línea es libre).
 */
import type { CreateOrderInput, CreateSaleInput, LineInput } from '@fa/shared';
import type { CartLine } from './posCart';

export function toLineInputs(lines: readonly CartLine[]): LineInput[] {
  return lines.map((line): LineInput => {
    const unit = line.realUnitCents === null ? {} : { unitPriceCents: line.realUnitCents };
    if (line.kind === 'product') {
      return { kind: 'product', variantId: line.variantId, quantity: line.quantity, note: line.note, ...unit };
    }
    if (line.kind === 'service') {
      return {
        kind: 'service',
        serviceId: line.serviceId,
        optionIds: line.options.map((option) => option.optionId),
        quantity: line.quantity,
        note: line.note,
        ...unit,
      };
    }
    return { kind: 'custom', description: line.description, quantity: line.quantity, unitPriceCents: line.realUnitCents ?? 0, note: line.note };
  });
}

export interface CustomerRef {
  id: number | null;
  name: string;
  phone: string;
  document: string;
}

export interface SaleInputArgs {
  clientUuid: string;
  /** Solo admin/owner: el vendedor opera siempre en su puesto. */
  locationId?: number;
  lines: readonly CartLine[];
  paymentMethod: string;
  /** Solo efectivo. */
  cashReceivedCents?: number | null;
  customer: CustomerRef | null;
  note?: string;
}

export function buildSaleInput(args: SaleInputArgs): CreateSaleInput {
  const { customer } = args;
  return {
    clientUuid: args.clientUuid,
    ...(args.locationId !== undefined ? { locationId: args.locationId } : {}),
    lines: toLineInputs(args.lines),
    paymentMethod: args.paymentMethod,
    ...(args.cashReceivedCents != null ? { cashReceivedCents: args.cashReceivedCents } : {}),
    ...(customer?.id != null ? { customerId: customer.id } : {}),
    customerName: customer?.name ?? '',
    customerDocument: customer?.document ?? '',
    note: args.note ?? '',
  };
}

export interface OrderInputArgs {
  clientUuid: string;
  locationId?: number;
  lines: readonly CartLine[];
  customer: CustomerRef;
  dueDate: string | null;
  notes: string;
  initialPayment?: { clientUuid: string; amountCents: number; paymentMethod: string } | null;
}

export function buildOrderInput(args: OrderInputArgs): CreateOrderInput {
  const { customer, initialPayment } = args;
  return {
    clientUuid: args.clientUuid,
    ...(args.locationId !== undefined ? { locationId: args.locationId } : {}),
    ...(customer.id !== null ? { customerId: customer.id } : {}),
    customerName: customer.name,
    customerPhone: customer.phone,
    lines: toLineInputs(args.lines),
    dueDate: args.dueDate,
    notes: args.notes,
    ...(initialPayment && initialPayment.amountCents > 0 ? { initialPayment: { note: '', ...initialPayment } } : {}),
  };
}
