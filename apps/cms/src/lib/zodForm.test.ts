import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { categorySchema, createUserSchema } from '@fa/shared';
import { fieldError, firstError, parseWith } from './zodForm';

describe('parseWith', () => {
  it('devuelve los datos con los defaults del esquema', () => {
    const result = parseWith(categorySchema, { kind: 'product', name: 'Polos', slug: 'polos' });
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.data.isActive, true);
  });

  it('indexa el primer error por campo', () => {
    const result = parseWith(createUserSchema, { email: 'no-es-email', password: '123', name: 'Ana Ruiz', role: 'seller', locationId: null });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.ok(fieldError(result.errors, 'email'));
      assert.ok(fieldError(result.errors, 'password'));
      assert.match(fieldError(result.errors, 'locationId') ?? '', /puesto/);
      assert.ok(firstError(result.errors));
    }
  });
});
