import { isCategory } from '@/domain/entities/category';
import { unsafeCategoryId } from '@/domain/value-objects/category-id';

const validCategory = {
  id: unsafeCategoryId('flowers'),
  name: 'Flowers',
  requiredCount: 4,
};

describe('Category', () => {
  it('accepts a valid category', () => {
    expect(isCategory(validCategory)).toBe(true);
  });

  it.each([
    null,
    undefined,
    {},
    { ...validCategory, id: '' },
    { ...validCategory, name: '' },
    { ...validCategory, name: '   ' },
    { ...validCategory, requiredCount: 0 },
    { ...validCategory, requiredCount: -1 },
    { ...validCategory, requiredCount: 1.5 },
    { ...validCategory, requiredCount: '4' },
  ])('rejects the invalid category %p', (value) => {
    expect(isCategory(value)).toBe(false);
  });
});
