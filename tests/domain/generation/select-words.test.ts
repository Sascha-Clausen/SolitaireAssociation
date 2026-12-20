import fc from 'fast-check';
import { createRandom } from '@/domain/generation/random';
import { selectWords, type SelectWordsOptions } from '@/domain/generation/select-words';
import type { WordBank, WordBankCategory } from '@/domain/generation/word-bank';

function category(id: string, name: string, words: readonly string[]): WordBankCategory {
  return { id, name, words };
}

const CATEGORIES: readonly WordBankCategory[] = [
  category('fruits', 'Fruits', ['Apple', 'Banana', 'Mango', 'Pear', 'Kiwi', 'Grape']),
  category('animals', 'Animals', ['Dog', 'Cat', 'Horse', 'Sheep', 'Goat', 'Rabbit']),
  category('tools', 'Tools', ['Hammer', 'Saw', 'Drill', 'Wrench', 'Chisel', 'Pliers']),
  category('vehicles', 'Vehicles', ['Car', 'Bus', 'Train', 'Truck', 'Bicycle', 'Tram']),
  category('instruments', 'Instruments', ['Piano', 'Violin', 'Flute', 'Drum', 'Harp', 'Tuba']),
  category('desserts', 'Desserts', ['Ice Cream', 'Pie', 'Cake', 'Tart', 'Fudge', 'Mousse']),
  category('colors', 'Colors', ['Red', 'Blue', 'Green', 'Purple', 'Yellow', 'White']),
];

const BANK: WordBank = { version: 1, language: 'en', categories: CATEGORIES, neverTogether: [] };

/** Four categories of 4 words make exactly the 20-card target. */
const OPTIONS: SelectWordsOptions = {
  minCards: 20,
  wordsPerCategory: { min: 4, max: 4 },
  avoid: [],
};

const seeds = fc.integer({ min: 0, max: 2 ** 32 - 1 });

function pickedIds(seed: number, bank: WordBank = BANK, options = OPTIONS): string[] {
  const selection = selectWords(bank, options, createRandom(seed));
  if (selection === null) {
    throw new Error('Expected a selection.');
  }

  return selection.categories.map((picked) => picked.id);
}

describe('selectWords', () => {
  it('adds distinct categories until the cards reach the target, each needing every word picked', () => {
    fc.assert(
      fc.property(seeds, (seed) => {
        const selection = selectWords(BANK, OPTIONS, createRandom(seed));

        expect(selection?.categories).toHaveLength(4);
        expect(new Set(selection?.categories.map((picked) => picked.id)).size).toBe(4);
        for (const picked of selection?.categories ?? []) {
          const source = CATEGORIES.find((candidate) => candidate.id === picked.id);
          expect(picked).toEqual({ id: picked.id, name: source?.name, requiredCount: 4 });
        }
      }),
    );
  });

  it('picks distinct words of each chosen category from the bank', () => {
    fc.assert(
      fc.property(seeds, (seed) => {
        const selection = selectWords(BANK, OPTIONS, createRandom(seed));

        for (const picked of selection?.categories ?? []) {
          const words = (selection?.cards ?? [])
            .filter((card) => card.type === 'word' && card.categoryId === picked.id)
            .map((card) => (card.type === 'word' ? card.text : ''));
          const source = CATEGORIES.find((candidate) => candidate.id === picked.id);

          expect(words).toHaveLength(4);
          expect(new Set(words).size).toBe(4);
          for (const word of words) {
            expect(source?.words).toContain(word);
          }
        }
      }),
    );
  });

  it('builds one face-up category card and word cards with the section 6 IDs', () => {
    const selection = selectWords(
      { version: 1, language: 'en', categories: [CATEGORIES[5]], neverTogether: [] },
      { minCards: 7, wordsPerCategory: { min: 6, max: 6 }, avoid: [] },
      createRandom(1),
    );

    expect(selection?.cards).toEqual(
      expect.arrayContaining([
        {
          id: 'category-desserts',
          type: 'category',
          categoryId: 'desserts',
          name: 'Desserts',
          faceUp: true,
        },
        {
          id: 'word-desserts-ice-cream',
          type: 'word',
          categoryId: 'desserts',
          text: 'Ice Cream',
          faceUp: true,
        },
      ]),
    );
    expect(selection?.cards).toHaveLength(7);
  });

  describe('with a band of word counts', () => {
    const banded: SelectWordsOptions = { ...OPTIONS, wordsPerCategory: { min: 3, max: 9 } };

    function wordCounts(seed: number): { readonly id: string; readonly words: number }[] {
      const selection = selectWords(BANK, banded, createRandom(seed));
      return (selection?.categories ?? []).map((picked) => ({
        id: picked.id,
        words: (selection?.cards ?? []).filter(
          (card) => card.type === 'word' && card.categoryId === picked.id,
        ).length,
      }));
    }

    it('gives each category its own count, from the band minimum up to its bank words', () => {
      fc.assert(
        fc.property(seeds, (seed) => {
          const selection = selectWords(BANK, banded, createRandom(seed));

          for (const picked of selection?.categories ?? []) {
            const available = CATEGORIES.find((candidate) => candidate.id === picked.id)?.words
              .length;
            expect(picked.requiredCount).toBeGreaterThanOrEqual(3);
            expect(picked.requiredCount).toBeLessThanOrEqual(Math.min(9, available ?? 0));
          }
          const cards = (selection?.categories ?? []).map((picked) => picked.requiredCount + 1);
          const total = cards.reduce((sum, count) => sum + count, 0);
          expect(total).toBeGreaterThanOrEqual(20);
          expect(total - cards[cards.length - 1]).toBeLessThan(20);
          expect(wordCounts(seed)).toEqual(
            (selection?.categories ?? []).map((picked) => ({
              id: picked.id,
              words: picked.requiredCount,
            })),
          );
        }),
      );
    });

    it('varies the count between categories and seeds, reaching both ends', () => {
      const counts = new Set(
        Array.from({ length: 50 }, (_, seed) => wordCounts(seed).map(({ words }) => words)).flat(),
      );

      // The bank holds 6 words per category, so 9 is capped to 6.
      expect([...counts].sort()).toEqual([3, 4, 5, 6]);
    });
  });

  it('gives the same selection for the same seed', () => {
    fc.assert(
      fc.property(seeds, (seed) => {
        expect(selectWords(BANK, OPTIONS, createRandom(seed))).toEqual(
          selectWords(BANK, OPTIONS, createRandom(seed)),
        );
      }),
    );
  });

  it('never picks two categories marked never together', () => {
    const bank: WordBank = {
      ...BANK,
      neverTogether: [
        ['fruits', 'desserts'],
        ['colors', 'fruits'],
        ['tools', 'vehicles'],
      ],
    };

    fc.assert(
      fc.property(seeds, (seed) => {
        const ids = pickedIds(seed, bank);

        for (const [first, second] of bank.neverTogether) {
          expect(ids.includes(first) && ids.includes(second)).toBe(false);
        }
      }),
    );
  });

  it('skips the avoided categories when enough others remain', () => {
    const avoid = ['fruits', 'animals', 'tools'];

    fc.assert(
      fc.property(seeds, (seed) => {
        const ids = pickedIds(seed, BANK, { ...OPTIONS, avoid });

        expect(ids.filter((id) => avoid.includes(id))).toEqual([]);
      }),
    );
  });

  it('ignores the avoided categories when the others hold too few cards', () => {
    const avoid = ['fruits', 'animals', 'tools', 'vehicles'];

    expect(pickedIds(7, BANK, { ...OPTIONS, avoid })).toHaveLength(4);
  });

  it('ignores the avoided categories when the others cannot be picked together', () => {
    const bank: WordBank = {
      ...BANK,
      neverTogether: [
        ['instruments', 'desserts'],
        ['instruments', 'colors'],
        ['desserts', 'colors'],
      ],
    };

    expect(
      pickedIds(3, bank, {
        ...OPTIONS,
        minCards: 10,
        avoid: ['fruits', 'animals', 'tools', 'vehicles'],
      }),
    ).toHaveLength(2);
  });

  it('returns null when no compatible set can be picked', () => {
    const bank: WordBank = {
      version: 1,
      language: 'en',
      categories: CATEGORIES.slice(0, 2),
      neverTogether: [['fruits', 'animals']],
    };

    expect(selectWords(bank, { ...OPTIONS, minCards: 10 }, createRandom(1))).toBeNull();
  });

  it('returns null when the whole bank holds too few cards for the target', () => {
    const bank: WordBank = {
      version: 1,
      language: 'en',
      categories: CATEGORIES.slice(0, 3),
      neverTogether: [],
    };

    expect(selectWords(bank, OPTIONS, createRandom(1))).toBeNull();
  });
});
