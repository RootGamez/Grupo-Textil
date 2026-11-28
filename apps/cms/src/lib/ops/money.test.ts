import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { cashQuickAmounts, centsToInput, changeFor, parseSolesInput } from './money';

describe('parseSolesInput', () => {
  it('acepta punto, coma y prefijo S/', () => {
    assert.equal(parseSolesInput('12'), 1200);
    assert.equal(parseSolesInput('12.5'), 1250);
    assert.equal(parseSolesInput('12,50'), 1250);
    assert.equal(parseSolesInput('S/ 23'), 2300);
  });
  it('devuelve null para vacío, basura o negativos', () => {
    assert.equal(parseSolesInput(''), null);
    assert.equal(parseSolesInput('abc'), null);
    assert.equal(parseSolesInput('-5'), null);
    assert.equal(parseSolesInput('.'), null);
  });
  it('rechaza montos sobre el máximo', () => {
    assert.equal(parseSolesInput('99999999'), null);
  });
});

describe('centsToInput', () => {
  it('omite decimales cuando son enteros', () => {
    assert.equal(centsToInput(2300), '23');
    assert.equal(centsToInput(2350), '23.50');
    assert.equal(centsToInput(null), '');
  });
});

describe('cashQuickAmounts / changeFor', () => {
  it('ofrece el total exacto y billetes que lo cubren', () => {
    assert.deepEqual(cashQuickAmounts(2300), [2300, 3000, 5000, 10000]);
  });
  it('sin total no hay atajos', () => {
    assert.deepEqual(cashQuickAmounts(0), []);
  });
  it('calcula el vuelto solo si alcanza', () => {
    assert.equal(changeFor(2300, 5000), 2700);
    assert.equal(changeFor(2300, 2300), 0);
    assert.equal(changeFor(2300, 2000), null);
    assert.equal(changeFor(2300, null), null);
  });
});
