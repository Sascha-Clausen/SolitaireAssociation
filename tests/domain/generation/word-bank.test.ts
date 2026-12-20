import {
  validateWordBank,
  wordSlug,
  type WordBank,
  type WordBankCategory,
} from '@/domain/generation/word-bank';
import type { ValidationIssueCode } from '@/domain/models/validation';

/**
 * Twelve more categories with made-up but plain words (`Zzaa`, `Zzab`, …), unique across the bank.
 */
function buildFillerCategories(): WordBankCategory[] {
  return Array.from({ length: 12 }, (_, index) => {
    const letter = String.fromCharCode(97 + index);
    return {
      id: `filler-${letter}`,
      name: `Filler ${letter.toUpperCase()}`,
      words: Array.from(
        { length: 6 },
        (__, word) => `Zz${letter}${String.fromCharCode(97 + word)}`,
      ),
    };
  });
}

/**
 * The smallest set of categories a bank may have: 21, the most a Hard level can need, each with 6
 * words unique across the bank (3 is the minimum).
 */
function buildCategories(): WordBankCategory[] {
  return [
    {
      id: 'fruits',
      name: 'Fruits',
      words: ['Apple', 'Banana', 'Mango', 'Pear', 'Kiwi', 'Grape'],
    },
    {
      id: 'animals',
      name: 'Animals',
      words: ['Dog', 'Cat', 'Horse', 'Sheep', 'Goat', 'Rabbit'],
    },
    {
      id: 'tools',
      name: 'Tools',
      words: ['Hammer', 'Saw', 'Drill', 'Wrench', 'Chisel', 'Pliers'],
    },
    {
      id: 'vehicles',
      name: 'Vehicles',
      words: ['Car', 'Bus', 'Train', 'Truck', 'Bicycle', 'Tram'],
    },
    {
      id: 'instruments',
      name: 'Instruments',
      words: ['Piano', 'Violin', 'Flute', 'Drum', 'Harp', 'Trumpet'],
    },
    {
      id: 'furniture',
      name: 'Furniture',
      words: ['Chair', 'Table', 'Sofa', 'Desk', 'Bed', 'Shelf'],
    },
    {
      id: 'weather',
      name: 'Weather',
      words: ['Rain', 'Snow', 'Wind', 'Fog', 'Hail', 'Sleet'],
    },
    {
      id: 'trees',
      name: 'Trees',
      words: ['Oak', 'Pine', 'Birch', 'Maple', 'Willow', 'Cedar'],
    },
    {
      id: 'planets',
      name: 'Planets',
      words: ['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn'],
    },
    ...buildFillerCategories(),
  ];
}

/** 22 valid categories, one more than the minimum, leaving room for `neverTogether` pairs. */
function buildTenCategories(): WordBankCategory[] {
  return [
    ...buildCategories(),
    {
      id: 'desserts',
      name: 'Desserts',
      words: ['Pie', 'Cake', 'Tart', 'Fudge', 'Mousse', 'Pudding'],
    },
  ];
}

/** The categories (valid by default) with one of them changed. */
function buildCategoriesWithChange(
  categoryIndex: number,
  change: (category: WordBankCategory) => Partial<WordBankCategory>,
  categories: WordBankCategory[] = buildCategories(),
): WordBankCategory[] {
  return categories.map((category, index) =>
    index === categoryIndex ? { ...category, ...change(category) } : category,
  );
}

/** The categories (valid by default) with one word replaced. */
function buildCategoriesWithWord(
  categoryIndex: number,
  wordIndex: number,
  word: string,
  categories?: WordBankCategory[],
): WordBankCategory[] {
  return buildCategoriesWithChange(
    categoryIndex,
    ({ words }) => ({ words: words.map((old, i) => (i === wordIndex ? word : old)) }),
    categories,
  );
}

/** A word bank that satisfies every rule in docs/level-format.md §10.3. */
function buildWordBank(overrides: Partial<WordBank> = {}): WordBank {
  return {
    version: 1,
    language: 'en',
    categories: buildCategories(),
    neverTogether: [],
    ...overrides,
  };
}

/** The result of a bank rejected for exactly one issue, whatever its message says. */
function rejectionWith(code: ValidationIssueCode, path: string) {
  return { ok: false, issues: [{ code, path, message: expect.any(String) }] };
}

describe('validateWordBank', () => {
  it('returns the word bank when it is valid', () => {
    const result = validateWordBank(buildWordBank());

    expect(result).toEqual({ ok: true, wordBank: buildWordBank() });
  });

  it('strips unknown extra properties from the bank and its categories', () => {
    const bank = buildWordBank();
    const raw = {
      ...bank,
      extraBankProp: 'should be stripped',
      categories: bank.categories.map((category, index) =>
        index === 0 ? { ...category, extraCategoryProp: 123 } : category,
      ),
    };

    const result = validateWordBank(raw);

    expect(result).toEqual({ ok: true, wordBank: bank });
    if (result.ok) {
      expect('extraBankProp' in result.wordBank).toBe(false);
      expect('extraCategoryProp' in result.wordBank.categories[0]).toBe(false);
    }
  });

  it('rejects a bank with no categories', () => {
    const result = validateWordBank(buildWordBank({ categories: [] }));

    expect(result).toEqual(rejectionWith('WORD_BANK_TOO_FEW_CATEGORIES', 'categories'));
  });

  it('rejects a bank with 20 categories, one fewer than the hardest difficulty can need', () => {
    const categories = buildCategories().slice(0, 20);

    const result = validateWordBank(buildWordBank({ categories }));

    expect(result).toEqual(rejectionWith('WORD_BANK_TOO_FEW_CATEGORIES', 'categories'));
  });

  it('rejects a category with fewer than 3 words, naming its path', () => {
    const categories = buildCategoriesWithChange(1, ({ words }) => ({ words: words.slice(0, 2) }));

    const result = validateWordBank(buildWordBank({ categories }));

    expect(result).toEqual(rejectionWith('WORD_BANK_TOO_FEW_WORDS', 'categories[1].words'));
  });

  it('accepts a category with 3 words, the fewest a generated category uses', () => {
    const categories = buildCategoriesWithChange(1, ({ words }) => ({ words: words.slice(0, 3) }));

    expect(validateWordBank(buildWordBank({ categories })).ok).toBe(true);
  });

  it.each([
    ['in another category', 1, 2, 'APPLE'],
    ['in the same category', 0, 3, 'apple'],
  ])(
    'rejects a word repeated %s, ignoring case, naming the repeat',
    (_where, categoryIndex, wordIndex, word) => {
      const categories = buildCategoriesWithWord(categoryIndex, wordIndex, word);

      const result = validateWordBank(buildWordBank({ categories }));

      expect(result).toEqual(
        rejectionWith(
          'WORD_BANK_WORD_DUPLICATE',
          `categories[${categoryIndex}].words[${wordIndex}]`,
        ),
      );
    },
  );

  it('rejects two words in one category that share a slug', () => {
    const categories = buildCategoriesWithWord(
      0,
      4,
      'Ice-Cream',
      buildCategoriesWithWord(0, 1, 'Ice Cream'),
    );

    const result = validateWordBank(buildWordBank({ categories }));

    expect(result).toEqual(
      rejectionWith('WORD_BANK_WORD_SLUG_DUPLICATE', 'categories[0].words[4]'),
    );
  });

  it.each([
    ['ID', 'id', 'fruits', 'WORD_BANK_CATEGORY_ID_DUPLICATE'],
    ['name', 'name', 'Fruits', 'WORD_BANK_CATEGORY_NAME_DUPLICATE'],
  ] as const)(
    'rejects a repeated category %s, naming the repeat',
    (_label, field, repeated, code) => {
      const categories = buildCategoriesWithChange(2, () => ({ [field]: repeated }));

      const result = validateWordBank(buildWordBank({ categories }));

      expect(result).toEqual(rejectionWith(code, `categories[2].${field}`));
    },
  );

  it.each([
    ['a missing category second', ['tools', 'colors'], 'WORD_BANK_NEVER_TOGETHER_UNKNOWN_CATEGORY'],
    ['a missing category first', ['colors', 'tools'], 'WORD_BANK_NEVER_TOGETHER_UNKNOWN_CATEGORY'],
    ['the same category twice', ['tools', 'tools'], 'WORD_BANK_NEVER_TOGETHER_SAME_CATEGORY'],
  ] as const)(
    'rejects a neverTogether entry naming %s, naming the entry',
    (_label, entry, code) => {
      // 22 categories, so 21 can still be picked together despite the pair.
      const categories = buildTenCategories();
      // The first entry is valid: only the second one is reported.
      const neverTogether = [['fruits', 'animals'] as const, entry];

      const result = validateWordBank(buildWordBank({ categories, neverTogether }));

      expect(result).toEqual(rejectionWith(code, 'neverTogether[1]'));
    },
  );

  it.each([
    ['one pair among 21 categories', buildCategories(), [['fruits', 'animals']]],
    [
      'three separate pairs among 22 categories',
      buildTenCategories(),
      [
        ['fruits', 'animals'],
        ['tools', 'vehicles'],
        ['instruments', 'furniture'],
      ],
    ],
  ] as const)(
    'rejects a bank where no 21 categories can be picked together: %s',
    (_label, categories, neverTogether) => {
      const result = validateWordBank(buildWordBank({ categories, neverTogether }));

      expect(result).toEqual(
        rejectionWith('WORD_BANK_NO_COMPATIBLE_CATEGORY_SET', 'neverTogether'),
      );
    },
  );

  // In both banks, picking categories first-come stops short of 21.
  it.each([
    [
      'the first category conflicts with five others',
      buildTenCategories(),
      [
        ['fruits', 'animals'],
        ['fruits', 'tools'],
        ['fruits', 'vehicles'],
        ['fruits', 'instruments'],
        ['fruits', 'furniture'],
      ],
    ],
    [
      'the second category conflicts with three later ones',
      buildTenCategories(),
      [
        ['animals', 'tools'],
        ['animals', 'vehicles'],
        ['animals', 'instruments'],
      ],
    ],
  ] as const)(
    'accepts a bank where 21 categories can be picked together although %s',
    (_label, categories, neverTogether) => {
      const wordBank = buildWordBank({ categories, neverTogether });

      const result = validateWordBank(wordBank);

      expect(result).toEqual({ ok: true, wordBank });
    },
  );

  it.each([null, undefined, [], 'word bank', 42])('rejects %p as not being an object', (raw) => {
    const result = validateWordBank(raw);

    expect(result).toEqual(rejectionWith('WORD_BANK_NOT_OBJECT', 'wordBank'));
  });

  it.each([undefined, '1', 0, -1, 1.5])('rejects the version %p', (version) => {
    const result = validateWordBank({ ...buildWordBank(), version });

    expect(result).toEqual(rejectionWith('WORD_BANK_VERSION_INVALID', 'version'));
  });

  it.each([
    ['categories', undefined, 'WORD_BANK_CATEGORIES_INVALID'],
    ['categories', 'fruits', 'WORD_BANK_CATEGORIES_INVALID'],
    ['categories', {}, 'WORD_BANK_CATEGORIES_INVALID'],
    ['neverTogether', undefined, 'WORD_BANK_NEVER_TOGETHER_INVALID'],
    ['neverTogether', 'fruits', 'WORD_BANK_NEVER_TOGETHER_INVALID'],
    ['neverTogether', {}, 'WORD_BANK_NEVER_TOGETHER_INVALID'],
  ] as const)('rejects %s given as %p, not an array', (field, value, code) => {
    const result = validateWordBank({ ...buildWordBank(), [field]: value });

    expect(result).toEqual(rejectionWith(code, field));
  });

  it.each([null, 'animals', 42, []])('rejects the category %p, not an object', (category) => {
    const categories = buildTenCategories().map((old, i) => (i === 1 ? category : old));

    const result = validateWordBank({ ...buildWordBank(), categories });

    expect(result).toEqual(rejectionWith('WORD_BANK_CATEGORY_INVALID', 'categories[1]'));
  });

  it.each([
    ['id', undefined, 'WORD_BANK_CATEGORY_ID_INVALID'],
    ['id', 42, 'WORD_BANK_CATEGORY_ID_INVALID'],
    ['id', '', 'WORD_BANK_CATEGORY_ID_INVALID'],
    ['id', 'Animals', 'WORD_BANK_CATEGORY_ID_INVALID'],
    ['id', 'farm animals', 'WORD_BANK_CATEGORY_ID_INVALID'],
    ['id', 'farm_animals', 'WORD_BANK_CATEGORY_ID_INVALID'],
    ['id', '-animals', 'WORD_BANK_CATEGORY_ID_INVALID'],
    ['id', 'animals-', 'WORD_BANK_CATEGORY_ID_INVALID'],
    ['id', 'farm--animals', 'WORD_BANK_CATEGORY_ID_INVALID'],
    ['name', undefined, 'WORD_BANK_CATEGORY_NAME_INVALID'],
    ['name', 42, 'WORD_BANK_CATEGORY_NAME_INVALID'],
    ['name', '', 'WORD_BANK_CATEGORY_NAME_INVALID'],
    ['words', undefined, 'WORD_BANK_WORDS_INVALID'],
    ['words', 'Dog Cat Horse', 'WORD_BANK_WORDS_INVALID'],
    ['words', {}, 'WORD_BANK_WORDS_INVALID'],
  ] as const)('rejects a category whose %s is %p', (field, value, code) => {
    const categories = buildCategoriesWithChange(
      1,
      () => ({ [field]: value }),
      buildTenCategories(),
    );

    const result = validateWordBank({ ...buildWordBank(), categories });

    expect(result).toEqual(rejectionWith(code, `categories[1].${field}`));
  });

  it('accepts a kebab-case category ID of two parts', () => {
    const categories = buildCategoriesWithChange(1, () => ({ id: 'farm-animals' }));
    const wordBank = buildWordBank({ categories });

    const result = validateWordBank(wordBank);

    expect(result).toEqual({ ok: true, wordBank });
  });

  it.each(['Käfer', 'Weiß', 'Öl', 'Über-Ei'])(
    'accepts the German word %p only in a German bank',
    (word) => {
      const categories = buildCategoriesWithWord(1, 2, word);
      const german = buildWordBank({ categories, language: 'de' });

      expect(validateWordBank(german)).toEqual({ ok: true, wordBank: german });
      expect(validateWordBank({ ...german, language: 'en' })).toEqual(
        rejectionWith('WORD_BANK_WORD_INVALID', 'categories[1].words[2]'),
      );
    },
  );

  it('rejects letters outside the German alphabet in a German bank', () => {
    const categories = buildCategoriesWithWord(1, 2, 'Café');

    expect(validateWordBank(buildWordBank({ categories, language: 'de' }))).toEqual(
      rejectionWith('WORD_BANK_WORD_INVALID', 'categories[1].words[2]'),
    );
  });

  it('keeps the language of the bank', () => {
    const result = validateWordBank(buildWordBank({ language: 'de' }));

    expect(result.ok && result.wordBank.language).toBe('de');
  });

  it.each([undefined, 'fr', 'english', 'german', 3, null])(
    'rejects the language %p, naming only the language',
    (language) => {
      const result = validateWordBank({ ...buildWordBank(), language });

      expect(result).toEqual(rejectionWith('WORD_BANK_LANGUAGE_INVALID', 'language'));
    },
  );

  it.each([
    42,
    null,
    '',
    ' Dog',
    'Dog ',
    '-Dog',
    'Dog-',
    'Café',
    'Route66',
    "Rock'n'Roll",
    'Ice  Cream',
    'Ice - Cream',
    'Ice Cream Cone',
    'Merry-Go-Round',
    'Ice Cream-Cone',
  ])('rejects the word %p, not plain English of one or two words', (word) => {
    // Some of these are not strings: the validator takes untrusted data.
    const categories = buildCategoriesWithWord(1, 2, word as string);

    const result = validateWordBank({ ...buildWordBank(), categories });

    expect(result).toEqual(rejectionWith('WORD_BANK_WORD_INVALID', 'categories[1].words[2]'));
  });

  it.each(['Ice Cream', 'T-Shirt'])('accepts the word %p', (word) => {
    const wordBank = buildWordBank({ categories: buildCategoriesWithWord(1, 2, word) });

    const result = validateWordBank(wordBank);

    expect(result).toEqual({ ok: true, wordBank });
  });

  it.each([
    null,
    'fruits',
    {},
    [],
    ['fruits'],
    ['fruits', 'animals', 'tools'],
    ['fruits', 42],
    [42, 'fruits'],
  ])('rejects the neverTogether entry %p, not a pair of strings', (entry) => {
    // The first entry is valid: only the second one is reported.
    const neverTogether = [['fruits', 'animals'], entry];

    const result = validateWordBank({
      ...buildWordBank({ categories: buildTenCategories() }),
      neverTogether,
    });

    expect(result).toEqual(rejectionWith('WORD_BANK_NEVER_TOGETHER_INVALID', 'neverTogether[1]'));
  });
});

describe('wordSlug', () => {
  it('lower-cases a one-word text', () => {
    expect(wordSlug('Apple')).toBe('apple');
  });

  it('joins two words with a hyphen', () => {
    expect(wordSlug('Ice Cream')).toBe('ice-cream');
  });

  it('keeps an existing hyphen', () => {
    expect(wordSlug('Yo-Yo')).toBe('yo-yo');
  });
});
