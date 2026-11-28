import { describe, expect, it } from 'vitest';
import {
  categorySchema,
  createQuoteSchema,
  priceTiersSchema,
  productSchema,
  registerEventSchema,
  variantMatrixSchema,
} from './catalogSchemas';
import {
  adjustmentSchema,
  closeSessionSchema,
  createOrderSchema,
  createSaleSchema,
  expenseSchema,
  orderPaymentSchema,
  orderStatusSchema,
  productionSchema,
  transferSchema,
  voidSchema,
} from './backoffice';
import { createUserSchema, customerSchema, locationUpdateSchema, updateUserSchema } from './validation';

const UUID = '3f0a1c52-7d4e-4b8a-9c11-2e5f6a7b8c9d';

describe('usuarios', () => {
  it('un vendedor necesita puesto', () => {
    const base = { email: 'v@fa.pe', password: 'clave-segura', name: 'Vendedora' };
    expect(createUserSchema.safeParse({ ...base, role: 'seller' }).success).toBe(false);
    expect(createUserSchema.safeParse({ ...base, role: 'seller', locationId: 2 }).success).toBe(true);
    expect(createUserSchema.safeParse({ ...base, role: 'admin' }).success).toBe(true);
  });

  it('rechaza roles de la pizzería y quitar el puesto a un vendedor', () => {
    expect(updateUserSchema.safeParse({ role: 'cashier' }).success).toBe(false);
    expect(updateUserSchema.safeParse({ role: 'seller', locationId: null }).success).toBe(false);
    expect(updateUserSchema.safeParse({ isActive: false }).success).toBe(true);
  });
});

describe('puestos y clientes', () => {
  it('la serie de nota de venta es de 4 caracteres A-Z0-9', () => {
    expect(locationUpdateSchema.safeParse({ receiptSeries: 'NV04' }).success).toBe(true);
    expect(locationUpdateSchema.safeParse({ receiptSeries: 'nv4' }).success).toBe(false);
  });

  it('cliente: nombre requerido, tipo cerrado y textos sin caracteres de control', () => {
    expect(customerSchema.parse({ name: 'I.E. San Juan', type: 'colegio' })).toMatchObject({ phone: '', notes: '' });
    expect(customerSchema.safeParse({ name: '', type: 'persona' }).success).toBe(false);
    expect(customerSchema.safeParse({ name: 'X', type: 'gobierno' }).success).toBe(false);
    expect(customerSchema.safeParse({ name: 'Ana‮', type: 'persona' }).success).toBe(false);
  });
});

describe('catálogo', () => {
  it('categoría con kind y slug válidos', () => {
    expect(categorySchema.safeParse({ kind: 'service', slug: 'bordados', name: 'Bordados' }).success).toBe(true);
    expect(categorySchema.safeParse({ kind: 'service', slug: 'Bordados!', name: 'Bordados' }).success).toBe(false);
  });

  it('las escalas usan las reglas de tiersError', () => {
    expect(priceTiersSchema.safeParse([{ minQty: 12, unitPriceCents: 2000 }]).success).toBe(false);
    expect(
      priceTiersSchema.safeParse([
        { minQty: 1, unitPriceCents: 2500 },
        { minQty: 12, unitPriceCents: 2000 },
      ]).success,
    ).toBe(true);
  });

  it('producto: defaults y escalas opcionales', () => {
    const parsed = productSchema.parse({ categoryId: 1, name: 'Polo' });
    expect(parsed).toMatchObject({ description: '', showPriceOnWeb: true });
    expect(productSchema.safeParse({ categoryId: 1, name: 'Polo', tiers: [{ minQty: 6, unitPriceCents: 100 }] }).success).toBe(
      false,
    );
  });

  it('matriz de variantes: tallas × colores sin repetir', () => {
    expect(variantMatrixSchema.safeParse({ sizes: ['S', 'M'], colors: ['Blanco'] }).success).toBe(true);
    expect(variantMatrixSchema.safeParse({ sizes: ['S', 'S'], colors: [] }).success).toBe(false);
  });

  it('evento: exactamente uno de productId/serviceId', () => {
    expect(registerEventSchema.safeParse({ productId: 1, type: 'view' }).success).toBe(true);
    expect(registerEventSchema.safeParse({ type: 'view' }).success).toBe(false);
    expect(registerEventSchema.safeParse({ productId: 1, serviceId: 2, type: 'quote_click' }).success).toBe(false);
  });

  it('cotización web: solo ids y cantidades (los precios los pone el servidor)', () => {
    const parsed = createQuoteSchema.parse({
      customerName: 'Ana',
      lines: [
        { kind: 'product', productId: 1, variantId: 3, quantity: 12, unitPriceCents: 1 },
        { kind: 'service', serviceId: 2, optionIds: [5], quantity: 12 },
      ],
    });
    expect(parsed.lines[0]).not.toHaveProperty('unitPriceCents');
    expect(createQuoteSchema.safeParse({ lines: [] }).success).toBe(false);
  });
});

describe('ventas', () => {
  const sale = {
    clientUuid: UUID,
    lines: [{ kind: 'product', variantId: 3, quantity: 1, unitPriceCents: 2300 }],
    paymentMethod: 'efectivo',
  };

  it('acepta precio real por línea (regateo) y usa efectivo por defecto', () => {
    expect(createSaleSchema.parse(sale).lines[0]).toMatchObject({ unitPriceCents: 2300 });
    const { paymentMethod: _omit, ...withoutMethod } = sale;
    expect(createSaleSchema.parse(withoutMethod).paymentMethod).toBe('efectivo');
  });

  it('exige clientUuid y al menos una línea', () => {
    expect(createSaleSchema.safeParse({ ...sale, clientUuid: 'x' }).success).toBe(false);
    expect(createSaleSchema.safeParse({ ...sale, lines: [] }).success).toBe(false);
  });

  it('la línea libre exige descripción y precio', () => {
    expect(
      createSaleSchema.safeParse({ ...sale, lines: [{ kind: 'custom', description: 'Arreglo de basta', quantity: 1, unitPriceCents: 500 }] })
        .success,
    ).toBe(true);
    expect(createSaleSchema.safeParse({ ...sale, lines: [{ kind: 'custom', quantity: 1, unitPriceCents: 500 }] }).success).toBe(
      false,
    );
    expect(createSaleSchema.safeParse({ ...sale, lines: [{ kind: 'custom', description: 'x', quantity: 1 }] }).success).toBe(false);
  });

  it('rechaza la misma variante dos veces (se suma la cantidad en una línea)', () => {
    const line = { kind: 'product', variantId: 3, quantity: 1 };
    expect(createSaleSchema.safeParse({ ...sale, lines: [line, line] }).success).toBe(false);
  });

  it('anular exige motivo', () => {
    expect(voidSchema.safeParse({ reason: '  ' }).success).toBe(false);
    expect(voidSchema.safeParse({ reason: 'Cobro duplicado' }).success).toBe(true);
  });

  it('cierre: cuadrar exige efectivo contado', () => {
    expect(closeSessionSchema.safeParse({ reconcile: true }).success).toBe(false);
    expect(closeSessionSchema.safeParse({ reconcile: true, countedCashCents: 15_000 }).success).toBe(true);
    expect(closeSessionSchema.safeParse({ countedCashCents: 15_000 }).success).toBe(false);
  });
});

describe('pedidos', () => {
  const order = {
    clientUuid: UUID,
    customerName: 'Club Deportivo Pisco',
    lines: [{ kind: 'service', serviceId: 2, optionIds: [1], quantity: 20, unitPriceCents: 1000 }],
  };

  it('acepta pedido con adelanto y fecha de entrega', () => {
    const parsed = createOrderSchema.parse({
      ...order,
      dueDate: '2026-12-15',
      initialPayment: { clientUuid: '6b1f0e7a-1c2d-4e3f-8a9b-0c1d2e3f4a5b', amountCents: 5000, paymentMethod: 'yape' },
    });
    expect(parsed.initialPayment?.amountCents).toBe(5000);
  });

  it('rechaza fechas inválidas y pedidos sin cliente', () => {
    expect(createOrderSchema.safeParse({ ...order, dueDate: '2026-02-30' }).success).toBe(false);
    expect(createOrderSchema.safeParse({ ...order, customerName: '' }).success).toBe(false);
  });

  it('cancelar exige motivo; otros estados no', () => {
    expect(orderStatusSchema.safeParse({ status: 'cancelled' }).success).toBe(false);
    expect(orderStatusSchema.safeParse({ status: 'cancelled', reason: 'El cliente desistió' }).success).toBe(true);
    expect(orderStatusSchema.safeParse({ status: 'ready' }).success).toBe(true);
  });

  it('abono positivo en céntimos', () => {
    expect(orderPaymentSchema.safeParse({ clientUuid: UUID, amountCents: 0, paymentMethod: 'yape' }).success).toBe(false);
    expect(orderPaymentSchema.safeParse({ clientUuid: UUID, amountCents: 12.5, paymentMethod: 'yape' }).success).toBe(false);
  });
});

describe('inventario y gastos', () => {
  it('producción: cantidades positivas sin variantes repetidas', () => {
    expect(productionSchema.safeParse({ locationId: 1, items: [{ variantId: 1, quantity: 10 }] }).success).toBe(true);
    expect(productionSchema.safeParse({ locationId: 1, items: [{ variantId: 1, quantity: 0 }] }).success).toBe(false);
    expect(
      productionSchema.safeParse({
        locationId: 1,
        items: [
          { variantId: 1, quantity: 1 },
          { variantId: 1, quantity: 2 },
        ],
      }).success,
    ).toBe(false);
  });

  it('traslado entre puestos distintos', () => {
    const items = [{ variantId: 1, quantity: 2 }];
    expect(transferSchema.safeParse({ fromLocationId: 1, toLocationId: 3, items }).success).toBe(true);
    expect(transferSchema.safeParse({ fromLocationId: 1, toLocationId: 1, items }).success).toBe(false);
  });

  it('ajuste por conteo: conteo ≥ 0 y nota obligatoria', () => {
    expect(adjustmentSchema.safeParse({ locationId: 1, items: [{ variantId: 1, countedQty: 0 }], note: 'Conteo mensual' }).success).toBe(
      true,
    );
    expect(adjustmentSchema.safeParse({ locationId: 1, items: [{ variantId: 1, countedQty: 3 }], note: '' }).success).toBe(false);
  });

  it('gasto con puesto opcional', () => {
    const parsed = expenseSchema.parse({ date: '2026-11-28', amountCents: 1500, categoryId: 1, paymentMethod: 'efectivo' });
    expect(parsed).toMatchObject({ locationId: null, paidFromRegister: false, description: '' });
  });
});
