import { isCategoryCard, isWordCard, type Card } from '@/domain/entities/card';
import { unsafeCardId } from '@/domain/value-objects/card-id';
import { unsafeCategoryId } from '@/domain/value-objects/category-id';

const flowers = unsafeCategoryId('flowers');

const wordCard: Card = {
  id: unsafeCardId('word-flowers-tulip'),
  type: 'word',
  categoryId: flowers,
  text: 'Tulip',
  faceUp: true,
};

const categoryCard: Card = {
  id: unsafeCardId('category-flowers'),
  type: 'category',
  categoryId: flowers,
  name: 'Flowers',
  faceUp: false,
};

describe('Card', () => {
  it('discriminates word cards from category cards', () => {
    expect(isWordCard(wordCard)).toBe(true);
    expect(isWordCard(categoryCard)).toBe(false);
    expect(isCategoryCard(categoryCard)).toBe(true);
    expect(isCategoryCard(wordCard)).toBe(false);
  });

  it('keeps the word text and category reference on word cards', () => {
    expect(wordCard.type).toBe('word');
    expect(wordCard.id).toBe('word-flowers-tulip');
    expect(wordCard.categoryId).toBe('flowers');
    if (isWordCard(wordCard)) {
      expect(wordCard.text).toBe('Tulip');
    }
  });

  it('keeps the category name on category cards', () => {
    expect(categoryCard.type).toBe('category');
    expect(categoryCard.id).toBe('category-flowers');
    expect(categoryCard.categoryId).toBe('flowers');
    if (isCategoryCard(categoryCard)) {
      expect(categoryCard.name).toBe('Flowers');
    }
  });
});
