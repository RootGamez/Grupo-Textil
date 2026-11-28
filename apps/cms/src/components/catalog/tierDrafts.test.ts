import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { canAddTier, draftsError, draftsFromTiers, suggestedNextDraft, tiersFromDrafts } from './tierDrafts';

const drafts = (rows: Array<[number | null, number | null]>) =>
  rows.map(([minQty, unitPriceCents], index) => ({ key: `k${index}`, minQty, unitPriceCents }));

describe('draftsError', () => {
  it('acepta una lista vacía ("A consultar")', () => {
    assert.equal(draftsError([]), null);
  });

  it('exige la escala desde 1', () => {
    assert.match(draftsError(drafts([[6, 1000]])) ?? '', /cantidad 1/);
  });

  it('rechaza que el precio por mayor suba', () => {
    assert.match(draftsError(drafts([[1, 1000], [12, 1500]])) ?? '', /no puede ser mayor/);
  });

  it('pide completar las filas a medias', () => {
    assert.match(draftsError(drafts([[1, 1000], [12, null]])) ?? '', /Completa/);
  });

  it('acepta escalas válidas', () => {
    assert.equal(draftsError(drafts([[1, 2500], [6, 2200], [12, 2000]])), null);
  });
});

describe('conversiones', () => {
  it('ignora las filas incompletas al armar las escalas', () => {
    assert.deepEqual(tiersFromDrafts(drafts([[1, 2500], [null, null], [12, null]])), [{ minQty: 1, unitPriceCents: 2500 }]);
  });

  it('ordena por cantidad al cargar', () => {
    const loaded = draftsFromTiers([{ minQty: 12, unitPriceCents: 2000 }, { minQty: 1, unitPriceCents: 2500 }]);
    assert.deepEqual(loaded.map((d) => d.minQty), [1, 12]);
  });

  it('sugiere 1, luego 6 y luego duplica', () => {
    assert.equal(suggestedNextDraft([]).minQty, 1);
    assert.equal(suggestedNextDraft(drafts([[1, 100]])).minQty, 6);
    assert.equal(suggestedNextDraft(drafts([[1, 100], [6, 90]])).minQty, 12);
  });

  it('limita a 10 escalas', () => {
    assert.equal(canAddTier(drafts(Array.from({ length: 10 }, (_, i) => [i + 1, 100]))), false);
    assert.equal(canAddTier(drafts([[1, 100]])), true);
  });
});
