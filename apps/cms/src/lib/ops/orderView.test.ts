import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { OrderSummaryRow } from '@fa/shared';
import { dueLabel, dueState, ordersQuery, sortByUrgency, statusActions, summarizeOrders } from './orderView';

const TODAY = '2026-11-28';

const row = (over: Partial<OrderSummaryRow>): OrderSummaryRow => ({
  id: 1,
  code: 'PED-000001',
  locationId: 1,
  customerName: 'Colegio',
  customerPhone: '',
  status: 'pending',
  totalCents: 10000,
  dueDate: null,
  createdAt: '',
  paidCents: 4000,
  balanceCents: 6000,
  ...over,
});

describe('vencimientos', () => {
  it('clasifica por cercanía', () => {
    assert.equal(dueState(null, TODAY), 'none');
    assert.equal(dueState('2026-11-27', TODAY), 'overdue');
    assert.equal(dueState('2026-11-28', TODAY), 'today');
    assert.equal(dueState('2026-11-30', TODAY), 'soon');
    assert.equal(dueState('2026-12-15', TODAY), 'ok');
  });
  it('redacta la etiqueta', () => {
    assert.equal(dueLabel('2026-11-28', TODAY), 'Entrega hoy');
    assert.equal(dueLabel('2026-11-25', TODAY), 'Vencido hace 3 días');
    assert.equal(dueLabel('2026-12-02', TODAY), 'Entrega 02/12/2026');
  });
});

describe('resumen y orden', () => {
  it('suma total, pagado, saldo y vencidos', () => {
    const summary = summarizeOrders([row({ dueDate: '2026-11-20' }), row({ id: 2, paidCents: 10000, balanceCents: 0 })], TODAY);
    assert.deepEqual(summary, { count: 2, totalCents: 20000, paidCents: 14000, balanceCents: 6000, overdueCount: 1 });
  });
  it('ordena por urgencia sin mutar', () => {
    const input = [row({ id: 1, dueDate: null }), row({ id: 2, dueDate: '2026-12-05' }), row({ id: 3, dueDate: '2026-11-20' })];
    assert.deepEqual(sortByUrgency(input).map((r) => r.id), [3, 2, 1]);
    assert.equal(input[0]!.id, 1);
  });
});

describe('acciones por rol', () => {
  it('el vendedor no entrega con saldo', () => {
    const deliver = statusActions('ready', 5000, 'seller').find((a) => a.to === 'delivered')!;
    assert.equal(deliver.blockedReason, 'Cobra el saldo antes de entregar');
  });
  it('el admin entrega con saldo pero con advertencia', () => {
    const deliver = statusActions('ready', 5000, 'admin').find((a) => a.to === 'delivered')!;
    assert.equal(deliver.blockedReason, null);
    assert.equal(deliver.warnBalance, true);
  });
  it('sin saldo el vendedor entrega; cancelar pide motivo; entregado no tiene acciones', () => {
    const actions = statusActions('ready', 0, 'seller');
    assert.equal(actions.find((a) => a.to === 'delivered')!.blockedReason, null);
    assert.equal(actions.find((a) => a.to === 'cancelled')!.needsReason, true);
    assert.deepEqual(statusActions('delivered', 0, 'admin'), []);
  });
});

describe('ordersQuery', () => {
  it('traduce filtros', () => {
    assert.equal(ordersQuery('open', null), 'open=1');
    assert.equal(ordersQuery('ready', 2), 'status=ready&locationId=2');
    assert.equal(ordersQuery('all', null), '');
  });
});
