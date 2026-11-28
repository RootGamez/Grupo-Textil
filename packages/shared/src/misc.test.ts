import { describe, expect, it } from 'vitest';
import { isReconciledSnapshot, type CashCloseSnapshot } from './dto';
import { isPublicMediaKey } from './media';
import { isAdminRole } from './types';

describe('isAdminRole', () => {
  it('owner y admin acceden a todo; seller no', () => {
    expect(isAdminRole('owner')).toBe(true);
    expect(isAdminRole('admin')).toBe(true);
    expect(isAdminRole('seller')).toBe(false);
  });
});

describe('isPublicMediaKey', () => {
  it('solo sirve claves bajo prefijos públicos', () => {
    expect(isPublicMediaKey('products/12/abc.webp')).toBe(true);
    expect(isPublicMediaKey('fabrics/1/x.jpg')).toBe(true);
    expect(isPublicMediaKey('private/backup.sql')).toBe(false);
    expect(isPublicMediaKey('products/')).toBe(false);
  });

  it('rechaza path traversal y rutas absolutas', () => {
    expect(isPublicMediaKey('products/../secret')).toBe(false);
    expect(isPublicMediaKey('/products/1.jpg')).toBe(false);
  });
});

describe('isReconciledSnapshot', () => {
  const base = {
    sessionId: 1,
    locationId: 1,
    openedAt: '2026-11-28 13:00:00',
    openingCashCents: 0,
    salesCount: 0,
    voidedSalesCount: 0,
    salesTotalCents: 0,
    salesDiscountCents: 0,
    orderPaymentsCount: 0,
    orderPaymentsCents: 0,
    incomeCents: 0,
    byMethod: [],
    cashExpensesCents: 0,
    topProducts: [],
    closedAt: '2026-11-28 23:00:00',
  };

  it('distingue cierres cuadrados de los no cuadrados', () => {
    const reconciled: CashCloseSnapshot = {
      ...base,
      reconciled: true,
      expectedCashCents: 1000,
      countedCashCents: 900,
      differenceCents: -100,
    };
    const unreconciled: CashCloseSnapshot = { ...base, reconciled: false };
    expect(isReconciledSnapshot(reconciled)).toBe(true);
    expect(isReconciledSnapshot(unreconciled)).toBe(false);
  });
});
