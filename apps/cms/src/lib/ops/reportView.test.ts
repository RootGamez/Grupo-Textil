import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { barPercent, bucketLabel, deltaTone, formatDelta, previousRange, rangeLabel, resolvePeriod } from './reportView';

describe('reportView', () => {
  it('resuelve períodos rápidos y personalizados', () => {
    assert.deepEqual(resolvePeriod('mes', { from: '', to: '' }, '2026-11-28'), { from: '2026-11-01', to: '2026-11-28' });
    assert.deepEqual(resolvePeriod('custom', { from: '2026-01-01', to: '2026-01-05' }, '2026-11-28'), { from: '2026-01-01', to: '2026-01-05' });
  });
  it('compara contra el mes anterior hasta el mismo día', () => {
    assert.deepEqual(previousRange({ from: '2026-11-01', to: '2026-11-15' }), { from: '2026-10-01', to: '2026-10-15' });
  });
  it('formatea deltas y tono (gastos al revés)', () => {
    assert.equal(formatDelta(12.5), '+12.5%');
    assert.equal(formatDelta(-3), '-3%');
    assert.equal(formatDelta(null), '—');
    assert.equal(deltaTone(10), 'up');
    assert.equal(deltaTone(10, false), 'down');
    assert.equal(deltaTone(null), 'flat');
  });
  it('calcula barras relativas', () => {
    assert.equal(barPercent(50, 100), 50);
    assert.equal(barPercent(0, 100), 0);
    assert.equal(barPercent(1, 1000), 2);
    assert.equal(barPercent(5, 0), 0);
  });
  it('etiqueta rangos y buckets', () => {
    assert.equal(rangeLabel({ from: '2026-11-28', to: '2026-11-28' }), '28/11/2026');
    assert.equal(bucketLabel('2026-11-28', 'day'), '28/11');
    assert.equal(bucketLabel('2026-11-01', 'month'), '11/2026');
  });
});
