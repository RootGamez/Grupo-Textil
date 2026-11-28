import { describe, expect, it } from 'vitest';
import { compareSizes, isValidSlug, slugify, variantLabel } from './catalog';

describe('slugify', () => {
  it('minúsculas, sin tildes ni símbolos, separado por guiones', () => {
    expect(slugify('  Polo Piqué  con Cuello! ')).toBe('polo-pique-con-cuello');
    expect(slugify('Bordado 3D / alto relieve')).toBe('bordado-3d-alto-relieve');
    expect(slugify('Ñandú & Compañía')).toBe('nandu-compania');
  });

  it('prefija "item" si queda vacío o solo con dígitos (choca con ids numéricos)', () => {
    expect(slugify('!!!')).toBe('item');
    expect(slugify('2024')).toBe('item-2024');
    expect(slugify('😀')).toBe('item');
  });

  it('recorta a 80 caracteres sin dejar guion final', () => {
    const slug = slugify(`${'a'.repeat(79)} b`);
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug.endsWith('-')).toBe(false);
  });

  it('siempre produce un slug válido', () => {
    for (const text of ['Polo', '2024', '', 'Sublimado — total', "D'Ángelo"]) {
      expect(isValidSlug(slugify(text))).toBe(true);
    }
  });
});

describe('isValidSlug', () => {
  it('exige minúsculas, dígitos y guiones simples, con al menos una letra', () => {
    expect(isValidSlug('polo-cuello-redondo')).toBe(true);
    expect(isValidSlug('Polo')).toBe(false);
    expect(isValidSlug('polo--x')).toBe(false);
    expect(isValidSlug('-polo')).toBe(false);
    expect(isValidSlug('123')).toBe(false);
  });
});

describe('compareSizes', () => {
  it('ordena tallas de letra según la talla real, no alfabéticamente', () => {
    expect(['XL', 'S', 'M', 'XXL', 'L', 'XS'].sort(compareSizes)).toEqual(['XS', 'S', 'M', 'L', 'XL', 'XXL']);
  });

  it('ordena tallas numéricas (niños) antes que las de letra, de menor a mayor', () => {
    expect(['M', '12', '4', 'S', '10'].sort(compareSizes)).toEqual(['4', '10', '12', 'S', 'M']);
  });

  it('las tallas desconocidas van al final en orden alfabético; "única" ("") primero', () => {
    expect(['Libre', 'M', '', 'Estándar'].sort(compareSizes)).toEqual(['', 'M', 'Estándar', 'Libre']);
  });

  it('no distingue mayúsculas', () => {
    expect(['l', 'S'].sort(compareSizes)).toEqual(['S', 'l']);
  });
});

describe('variantLabel', () => {
  it('une talla y color omitiendo vacíos', () => {
    expect(variantLabel({ size: 'M', color: 'Blanco' })).toBe('M / Blanco');
    expect(variantLabel({ size: '', color: 'Negro' })).toBe('Negro');
    expect(variantLabel({ size: '', color: '' })).toBe('');
  });
});
