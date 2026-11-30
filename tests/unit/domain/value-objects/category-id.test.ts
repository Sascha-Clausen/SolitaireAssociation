import {
  isCategoryId,
  parseCategoryId,
  unsafeCategoryId,
} from '@/domain/value-objects/category-id';

describe('CategoryId', () => {
  it('parses a non-empty identifier', () => {
    const result = parseCategoryId('flowers');

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toBe('flowers');
    }
  });

  it('preserves the identifier as a branded string at runtime', () => {
    expect(typeof unsafeCategoryId('flowers')).toBe('string');
    expect(unsafeCategoryId('flowers')).toBe('flowers');
  });

  it.each(['', '   ', ' flowers', 'flowers ', 42, null, undefined, {}, []])(
    'rejects the invalid value %p',
    (value) => {
      const result = parseCategoryId(value);

      expect(result.ok).toBe(false);
      if (!result.ok) {
        expect(result.issues).toEqual([
          expect.objectContaining({
            code: 'CATEGORY_ID_INVALID',
            path: 'categoryId',
          }),
        ]);
      }
    },
  );

  it('uses the supplied issue path', () => {
    const result = parseCategoryId('', 'categories[1].id');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.issues[0].path).toBe('categories[1].id');
    }
  });

  it('narrows with isCategoryId', () => {
    expect(isCategoryId('flowers')).toBe(true);
    expect(isCategoryId('')).toBe(false);
    expect(isCategoryId(null)).toBe(false);
  });
});
