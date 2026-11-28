/** Lógica pura de gastos: categorías en dos niveles y monto con expresiones ("12+10"). */
import { evaluateAmountExpression, hasOperator, type ExpenseCategoryNode } from '@fa/shared';

export interface CategoryOption {
  id: number;
  /** "Insumos" o "Insumos › Hilos". */
  label: string;
  isActive: boolean;
  parentId: number | null;
}

/** Aplana el árbol (padre, luego sus hijas). Una hija de padre inactivo cuenta como inactiva. */
export function flattenCategories(nodes: readonly ExpenseCategoryNode[]): CategoryOption[] {
  return nodes.flatMap((parent) => [
    { id: parent.id, label: parent.name, isActive: parent.isActive, parentId: null },
    ...parent.children.map((child) => ({
      id: child.id,
      label: `${parent.name} › ${child.name}`,
      isActive: parent.isActive && child.isActive,
      parentId: parent.id,
    })),
  ]);
}

export type AmountParse = { cents: number | null; error: string | null; isExpression: boolean };

/** Texto de monto → céntimos. Acepta "25", "12,50" y sumas/restas ("12+10+5"). Vacío = sin error y sin monto. */
export function parseAmountText(text: string): AmountParse {
  const trimmed = text.trim();
  if (trimmed === '') return { cents: null, error: null, isExpression: false };
  const result = evaluateAmountExpression(trimmed);
  if (!result.ok) return { cents: null, error: result.error, isExpression: hasOperator(trimmed) };
  if (result.cents <= 0) return { cents: null, error: 'El monto debe ser mayor a 0', isExpression: hasOperator(trimmed) };
  return { cents: result.cents, error: null, isExpression: hasOperator(trimmed) };
}
