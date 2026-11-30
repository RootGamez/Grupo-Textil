import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { OrderSummaryRow } from '@fa/shared';
import { BOARD_STATUSES, ORDER_STATUS_STYLE } from '../orderStatus';
import {
  boardSummary,
  defaultBoardStatus,
  dueLabel,
  dueState,
  groupByStatus,
  ordersQuery,
  sortByUrgency,
  splitActions,
  statusActions,
  summarizeOrders,
  withStatus,
} from './orderView';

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
  createdByName: null,
  editedAt: null,
  editedByName: null,
  paidCents: 4000,
  balanceCents: 6000,
  itemsSummary: '2× Camisa',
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

describe('tablero', () => {
  const rows = [
    row({ id: 1, status: 'pending', dueDate: '2026-12-10' }),
    row({ id: 2, status: 'pending', dueDate: '2026-11-20' }),
    row({ id: 3, status: 'ready', dueDate: '2026-11-28', balanceCents: 0, paidCents: 10000 }),
    row({ id: 4, status: 'delivered', dueDate: '2026-11-01' }),
    row({ id: 5, status: 'cancelled' }),
  ];
  it('agrupa por estado y ordena los abiertos por urgencia', () => {
    const groups = groupByStatus(rows);
    assert.deepEqual(groups.pending.map((r) => r.id), [2, 1]);
    assert.deepEqual(groups.ready.map((r) => r.id), [3]);
    assert.equal(groups.in_production.length, 0);
  });
  it('resume solo los abiertos: abiertos, atrasados y saldo', () => {
    assert.deepEqual(boardSummary(rows, TODAY), { openCount: 3, overdueCount: 1, balanceCents: 12000 });
  });
  it('elige la primera pestaña accionable con pedidos', () => {
    assert.equal(defaultBoardStatus(groupByStatus(rows)), 'pending');
    assert.equal(defaultBoardStatus(groupByStatus([rows[2]!])), 'ready');
    assert.equal(defaultBoardStatus(groupByStatus([])), 'pending');
  });
  it('la acción principal es el siguiente paso y cancelar queda en el menú', () => {
    const pending = splitActions(statusActions('pending', 0, 'seller'), 'pending');
    assert.equal(pending.primary?.to, 'in_production');
    assert.deepEqual(pending.rest.map((a) => a.to), ['ready', 'cancelled']);
    const ready = splitActions(statusActions('ready', 0, 'seller'), 'ready');
    assert.equal(ready.primary?.to, 'delivered');
    assert.equal(splitActions([], 'delivered').primary, null);
  });
  it('withStatus no muta y solo cambia el pedido indicado', () => {
    const next = withStatus(rows, 1, 'ready');
    assert.equal(next[0]!.status, 'ready');
    assert.equal(rows[0]!.status, 'pending');
    assert.equal(next[1], rows[1]);
  });
  it('hay estilo para cada estado del tablero', () => {
    assert.equal(BOARD_STATUSES.length, 5);
    for (const status of BOARD_STATUSES) assert.ok(ORDER_STATUS_STYLE[status].stripe);
  });
});

describe('ordersQuery', () => {
  it('traduce filtros', () => {
    assert.equal(ordersQuery('open', null), 'open=1');
    assert.equal(ordersQuery('ready', 2), 'status=ready&locationId=2');
    assert.equal(ordersQuery('all', null), '');
  });
});
