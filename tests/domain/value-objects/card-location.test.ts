import {
  isActiveLocation,
  isCardLocation,
  locationKey,
  locationsEqual,
  type CardLocation,
} from '@/domain/value-objects/card-location';
import { unsafeCardId } from '@/domain/value-objects/card-id';

const tableau: CardLocation = { kind: 'tableau', columnIndex: 1, cardIndex: 2 };
const drawPile: CardLocation = { kind: 'drawPile', index: 3 };
const wastePile: CardLocation = { kind: 'wastePile', index: 0 };
const foundationCategory: CardLocation = {
  kind: 'foundation',
  slotIndex: 1,
  role: 'category',
};
const foundationWord: CardLocation = {
  kind: 'foundation',
  slotIndex: 1,
  role: 'word',
  wordIndex: 2,
};
const removed: CardLocation = { kind: 'removed' };
const saved: CardLocation = {
  kind: 'saved',
  categoryCardId: unsafeCardId('category-a'),
  wordIndex: 0,
};

describe('CardLocation', () => {
  it.each([tableau, drawPile, wastePile, foundationCategory, foundationWord, removed, saved])(
    'accepts %p',
    (location) => {
      expect(isCardLocation(location)).toBe(true);
    },
  );

  it.each([
    null,
    {},
    { kind: 'tableau', columnIndex: -1, cardIndex: 0 },
    { kind: 'tableau', columnIndex: 0, cardIndex: 1.5 },
    { kind: 'drawPile', index: -1 },
    { kind: 'wastePile' },
    { kind: 'foundation', slotIndex: -1, role: 'category' },
    { kind: 'foundation', slotIndex: 0 },
    { kind: 'foundation', slotIndex: 0, role: 'other' },
    { kind: 'foundation', slotIndex: 0, role: 'word' },
    { kind: 'unknown' },
    { kind: 'saved', categoryCardId: 'category-a', wordIndex: -1 },
    { kind: 'saved', wordIndex: 0 },
  ])('rejects %p', (location) => {
    expect(isCardLocation(location)).toBe(false);
  });

  it('builds stable, unique keys for each location shape', () => {
    expect(locationKey(tableau)).toBe('tableau:1:2');
    expect(locationKey(drawPile)).toBe('drawPile:3');
    expect(locationKey(wastePile)).toBe('wastePile:0');
    expect(locationKey(foundationCategory)).toBe('foundation:1:category');
    expect(locationKey(foundationWord)).toBe('foundation:1:word:2');
    expect(locationKey(removed)).toBe('removed');
    expect(locationKey(saved)).toBe('saved:category-a:0');

    const keys = new Set(
      [tableau, drawPile, wastePile, foundationCategory, foundationWord, removed, saved].map(
        locationKey,
      ),
    );
    expect(keys.size).toBe(7);
  });

  it('compares locations by value', () => {
    expect(locationsEqual(tableau, { kind: 'tableau', columnIndex: 1, cardIndex: 2 })).toBe(true);
    expect(locationsEqual(tableau, { kind: 'tableau', columnIndex: 0, cardIndex: 2 })).toBe(false);
    expect(locationsEqual(foundationCategory, foundationWord)).toBe(false);
    expect(locationsEqual(removed, removed)).toBe(true);
  });

  it('distinguishes active locations from removed cards', () => {
    expect(isActiveLocation(tableau)).toBe(true);
    expect(isActiveLocation(drawPile)).toBe(true);
    expect(isActiveLocation(wastePile)).toBe(true);
    expect(isActiveLocation(foundationCategory)).toBe(true);
    expect(isActiveLocation(foundationWord)).toBe(true);
    expect(isActiveLocation(saved)).toBe(true);
    expect(isActiveLocation(removed)).toBe(false);
  });
});
