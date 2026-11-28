import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildMenuItemInput, type MenuItemFormValues } from './menuItemInput';

const BASE: MenuItemFormValues = {
  categoryId: 2,
  nameEs: ' Polo ',
  nameEn: '',
  descriptionEs: '',
  descriptionEn: '',
  slug: undefined,
  hasSizes: false,
  price: 36,
  overrides: new Map(),
  isFeatured: false,
  isActive: true,
};

describe('payload del ítem', () => {
  it('envía solo el precio único y no toca priceOverrides', () => {
    const input = buildMenuItemInput(BASE);
    assert.equal(input.price, 36);
    assert.equal('priceOverrides' in input, false);
    assert.equal(input.nameEs, 'Polo');
  });

  it('en categorías con tamaños envía price null y los overrides de tamaño', () => {
    const input = buildMenuItemInput({ ...BASE, hasSizes: true, overrides: new Map<number, number | null>([[1, 22], [2, null]]) });
    assert.equal(input.price, null);
    assert.deepEqual(input.priceOverrides, [{ sizeId: 1, price: 22 }]);
  });
});
