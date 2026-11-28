import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { CashSessionView } from './types';
import { cashDifference, differenceInfo, liveSummary } from './cash';

describe('caja', () => {
  it('calcula la diferencia y la redacta', () => {
    assert.equal(cashDifference(10000, 9500), -500);
    assert.equal(cashDifference(null, 9500), null);
    assert.equal(differenceInfo(0).text, 'La caja cuadra');
    assert.equal(differenceInfo(-500).tone, 'short');
    assert.match(differenceInfo(-500).text, /^Faltan/);
    assert.match(differenceInfo(250).text, /^Sobran/);
  });
  it('solo hay resumen en vivo cuando trae efectivo esperado', () => {
    const live = { summary: { expectedCashCents: 100 } } as unknown as CashSessionView;
    const frozen = { summary: { reconciled: false } } as unknown as CashSessionView;
    assert.equal(liveSummary(live)?.expectedCashCents, 100);
    assert.equal(liveSummary(frozen), null);
  });
});
