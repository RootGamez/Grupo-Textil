import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ExpenseCategoryNode } from '@fa/shared';
import { flattenCategories, parseAmountText } from './expenseView';

const node = (id: number, name: string, isActive: boolean, children: ExpenseCategoryNode[] = []): ExpenseCategoryNode => ({
  id,
  name,
  parentId: null,
  color: null,
  isActive,
  expenseCount: 0,
  children,
});

describe('flattenCategories', () => {
  it('lista padre e hijas con etiqueta jerárquica', () => {
    const tree = [node(1, 'Insumos', true, [node(2, 'Hilos', true)]), node(3, 'Local', false, [node(4, 'Alquiler', true)])];
    const flat = flattenCategories(tree);
    assert.deepEqual(flat.map((c) => c.label), ['Insumos', 'Insumos › Hilos', 'Local', 'Local › Alquiler']);
    assert.equal(flat[3]!.isActive, false);
  });
});

describe('parseAmountText', () => {
  it('suma expresiones y acepta coma decimal', () => {
    assert.equal(parseAmountText('12+10+5').cents, 2700);
    assert.equal(parseAmountText('12,50').cents, 1250);
    assert.equal(parseAmountText('12+10').isExpression, true);
  });
  it('vacío no es error; basura sí; cero no vale', () => {
    assert.deepEqual(parseAmountText(' '), { cents: null, error: null, isExpression: false });
    assert.ok(parseAmountText('12+').error);
    assert.ok(parseAmountText('0').error);
  });
});
