import { validateWordBank, type WordBank } from '@/domain/generation/word-bank';
import {
  categoryIdFromName,
  mergeWordBank,
  parseLevelsText,
  type LevelsTextCategory,
  type WordBankImportReport,
} from '@/domain/generation/word-bank-import';
import { deepFreeze } from '@tests/support/fixtures/deep-freeze';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';

/** A levels file's categories as the merge reads them, frozen so the merge cannot change them. */
function fileOf(categories: readonly LevelsTextCategory[]): readonly LevelsTextCategory[] {
  return deepFreeze<readonly LevelsTextCategory[]>(categories);
}

/** A merge report with every list empty, except the ones the test names. */
function reportWith(fields: Partial<WordBankImportReport>): WordBankImportReport {
  return {
    newCategories: [],
    extendedCategories: [],
    skippedWords: [],
    droppedCategories: [],
    suggestedNeverTogether: [],
    ...fields,
  };
}

describe('parseLevelsText', () => {
  it('skips header and blank lines, and returns a repeated name twice, in file order', () => {
    const text = [
      'Word Solitaire Associations Level 3:',
      '',
      'Furniture : Bed, Chair, Sofa',
      '   ',
      'Fruits : Apple, Pear',
      'Furniture : Lamp, Desk, Shelf',
    ].join('\n');

    expect(parseLevelsText(text)).toEqual({
      ok: true,
      categories: [
        { name: 'Furniture', words: ['Bed', 'Chair', 'Sofa'], line: 3 },
        { name: 'Fruits', words: ['Apple', 'Pear'], line: 5 },
        { name: 'Furniture', words: ['Lamp', 'Desk', 'Shelf'], line: 6 },
      ],
    });
  });

  it('trims, collapses inner spaces, and splits on the first colon only', () => {
    const text = [
      '  Hot   dog  :  Hot   dog , Sci-Fi  ,  Ice   Cream  ',
      'Time : Day: Night, Dusk',
    ].join('\n');

    expect(parseLevelsText(text)).toEqual({
      ok: true,
      categories: [
        { name: 'Hot dog', words: ['Hot dog', 'Sci-Fi', 'Ice Cream'], line: 1 },
        { name: 'Time', words: ['Day: Night', 'Dusk'], line: 2 },
      ],
    });
  });

  it('drops the empty words a stray comma leaves', () => {
    const result = parseLevelsText('Furniture : Bed, , Chair,');

    expect(result).toEqual({
      ok: true,
      categories: [{ name: 'Furniture', words: ['Bed', 'Chair'], line: 1 }],
    });
  });

  it('accepts mixed CRLF and LF line endings and a leading UTF-8 BOM', () => {
    const text = [
      '\uFEFFWord Solitaire Associations Level 1:\r\n',
      'Furniture : Bed, Chair\n',
      'Fruits : Apple, Pear\r\n',
    ].join('');

    expect(parseLevelsText(text)).toEqual({
      ok: true,
      categories: [
        { name: 'Furniture', words: ['Bed', 'Chair'], line: 2 },
        { name: 'Fruits', words: ['Apple', 'Pear'], line: 3 },
      ],
    });
  });

  it('reports every line with no colon or no name, in order, and returns no categories', () => {
    const text = [
      'Word Solitaire Associations Level 2:',
      'Furniture : Bed, Chair',
      '   Just some text   ',
      '',
      ' : Apple, Pear',
      'Fruits : Apple, Pear',
    ].join('\n');

    expect(parseLevelsText(text)).toEqual({
      ok: false,
      errors: [
        { line: 3, text: 'Just some text' },
        { line: 5, text: ': Apple, Pear' },
      ],
    });
  });
});

describe('categoryIdFromName', () => {
  it('derives the ID in lower case, with one hyphen per run of other characters and none at the ends', () => {
    expect(categoryIdFromName('Hot dog')).toBe('hot-dog');
    expect(categoryIdFromName('Sci-Fi')).toBe('sci-fi');
    expect(categoryIdFromName('  Rock & Roll!  ')).toBe('rock-roll');
    expect(categoryIdFromName('Fruits')).toBe('fruits');
  });
});

describe('mergeWordBank', () => {
  const bank = deepFreeze<WordBank>({
    version: 2,
    language: 'en',
    categories: [
      { id: 'fruits', name: 'Fruits', words: ['Apple', 'Pear', 'Plum'] },
      { id: 'hot-dog', name: 'Sausages', words: ['Bratwurst', 'Frankfurter', 'Chorizo'] },
    ],
    neverTogether: [['fruits', 'hot-dog']],
  });

  // Birds holds Parrot, so a txt category that lists parrot skips it as a duplicate owned by Birds.
  const birds = deepFreeze<WordBank>({
    version: 2,
    language: 'en',
    categories: [{ id: 'birds', name: 'Birds', words: ['Parrot', 'Robin', 'Sparrow'] }],
    neverTogether: [],
  });

  it('appends new categories after the existing ones, in file order, with the derived ID and the name as written', () => {
    const categories = fileOf([
      { name: 'Sci-Fi', words: ['Robot', 'Alien', 'Starship'], line: 1 },
      { name: 'Rock & Roll', words: ['Guitar', 'Drums', 'Amp'], line: 2 },
    ]);
    const sciFi = { id: 'sci-fi', name: 'Sci-Fi', words: ['Robot', 'Alien', 'Starship'] };
    const rockRoll = { id: 'rock-roll', name: 'Rock & Roll', words: ['Guitar', 'Drums', 'Amp'] };

    expect(mergeWordBank(bank, categories)).toEqual({
      wordBank: {
        version: 2,
        language: 'en',
        categories: [...bank.categories, sciFi, rockRoll],
        neverTogether: [['fruits', 'hot-dog']],
      },
      report: reportWith({ newCategories: [sciFi, rockRoll] }),
    });
  });

  it('extends a category whose name matches ignoring case, keeping its ID, name and words', () => {
    const categories = fileOf([{ name: 'fruits', words: ['Cherry', 'Fig'], line: 1 }]);

    expect(mergeWordBank(bank, categories)).toEqual({
      wordBank: {
        version: 2,
        language: 'en',
        categories: [
          { id: 'fruits', name: 'Fruits', words: ['Apple', 'Pear', 'Plum', 'Cherry', 'Fig'] },
          bank.categories[1],
        ],
        neverTogether: [['fruits', 'hot-dog']],
      },
      report: reportWith({
        extendedCategories: [{ id: 'fruits', name: 'Fruits', added: ['Cherry', 'Fig'] }],
      }),
    });
  });

  it('extends a category whose derived ID matches an existing ID, keeping its name', () => {
    const categories = fileOf([{ name: 'Hot Dog', words: ['Kielbasa', 'Corn Dog'], line: 1 }]);

    expect(mergeWordBank(bank, categories)).toEqual({
      wordBank: {
        version: 2,
        language: 'en',
        categories: [
          bank.categories[0],
          {
            id: 'hot-dog',
            name: 'Sausages',
            words: ['Bratwurst', 'Frankfurter', 'Chorizo', 'Kielbasa', 'Corn Dog'],
          },
        ],
        neverTogether: [['fruits', 'hot-dog']],
      },
      report: reportWith({
        extendedCategories: [{ id: 'hot-dog', name: 'Sausages', added: ['Kielbasa', 'Corn Dog'] }],
      }),
    });
  });

  it('does not add a word already in the matched category, ignoring case, and does not report it as skipped', () => {
    const categories = fileOf([{ name: 'fruits', words: ['apple', 'Cherry', 'PEAR'], line: 1 }]);

    expect(mergeWordBank(bank, categories)).toEqual({
      wordBank: {
        version: 2,
        language: 'en',
        categories: [
          { id: 'fruits', name: 'Fruits', words: ['Apple', 'Pear', 'Plum', 'Cherry'] },
          bank.categories[1],
        ],
        neverTogether: [['fruits', 'hot-dog']],
      },
      report: reportWith({
        extendedCategories: [{ id: 'fruits', name: 'Fruits', added: ['Cherry'] }],
      }),
    });
  });

  it('merges a name repeated in the file into one new category holding the union of its words', () => {
    const categories = fileOf([
      { name: 'Sci-Fi', words: ['Robot', 'Alien', 'Starship'], line: 1 },
      { name: 'Sci-Fi', words: ['Alien', 'Laser', 'robot'], line: 2 },
    ]);
    const sciFi = { id: 'sci-fi', name: 'Sci-Fi', words: ['Robot', 'Alien', 'Starship', 'Laser'] };

    expect(mergeWordBank(bank, categories)).toEqual({
      wordBank: {
        version: 2,
        language: 'en',
        categories: [...bank.categories, sciFi],
        neverTogether: [['fruits', 'hot-dog']],
      },
      report: reportWith({ newCategories: [sciFi] }),
    });
  });

  it('returns an equal bank and an all-empty report when there are no categories', () => {
    expect(mergeWordBank(bank, [])).toEqual({ wordBank: bank, report: reportWith({}) });
  });

  it('skips a word that is not plain English as invalid, with no owner key, and suggests no pair', () => {
    const categories = fileOf([
      {
        name: 'Pets',
        words: ['Dog', '10 hearts', 'Cat', 'Rock & Roll', 'Hamster', 'Three Word Name'],
        line: 1,
      },
    ]);
    const pets = { id: 'pets', name: 'Pets', words: ['Dog', 'Cat', 'Hamster'] };

    expect(mergeWordBank(bank, categories)).toStrictEqual({
      wordBank: {
        version: 2,
        language: 'en',
        categories: [...bank.categories, pets],
        neverTogether: [['fruits', 'hot-dog']],
      },
      report: reportWith({
        newCategories: [pets],
        skippedWords: [
          { category: 'Pets', word: '10 hearts', reason: 'invalid' },
          { category: 'Pets', word: 'Rock & Roll', reason: 'invalid' },
          { category: 'Pets', word: 'Three Word Name', reason: 'invalid' },
        ],
      }),
    });
  });

  it('checks words with the rule of the bank language, so a German bank takes umlauts', () => {
    const german = deepFreeze<WordBank>({ ...bank, language: 'de' });
    const categories = fileOf([
      { name: 'Tiere', words: ['Löwe', 'Bär', 'Känguru', '10 Hasen'], line: 1 },
    ]);
    const tiere = { id: 'tiere', name: 'Tiere', words: ['Löwe', 'Bär', 'Känguru'] };

    expect(mergeWordBank(german, categories)).toEqual({
      wordBank: { ...german, categories: [...german.categories, tiere] },
      report: reportWith({
        newCategories: [tiere],
        skippedWords: [{ category: 'Tiere', word: '10 Hasen', reason: 'invalid' }],
      }),
    });
  });

  it('skips a word another bank category holds, ignoring case, as a duplicate that names its owner, and suggests the pair', () => {
    const categories = fileOf([
      { name: 'Pets', words: ['parrot', 'Dog', 'Cat', 'Hamster'], line: 1 },
    ]);
    const pets = { id: 'pets', name: 'Pets', words: ['Dog', 'Cat', 'Hamster'] };

    expect(mergeWordBank(birds, categories)).toEqual({
      wordBank: {
        version: 2,
        language: 'en',
        categories: [...birds.categories, pets],
        neverTogether: [],
      },
      report: reportWith({
        newCategories: [pets],
        skippedWords: [{ category: 'Pets', word: 'parrot', reason: 'duplicate', owner: 'Birds' }],
        suggestedNeverTogether: [['pets', 'birds']],
      }),
    });
  });

  it('skips a word an earlier file category claimed, so the first claim wins, and suggests the pair', () => {
    const categories = fileOf([
      { name: 'Seats', words: ['Chair', 'Stool', 'Bench'], line: 1 },
      { name: 'Furniture', words: ['Chair', 'Bed', 'Desk', 'Lamp'], line: 2 },
    ]);
    const seats = { id: 'seats', name: 'Seats', words: ['Chair', 'Stool', 'Bench'] };
    const furniture = { id: 'furniture', name: 'Furniture', words: ['Bed', 'Desk', 'Lamp'] };

    expect(mergeWordBank(bank, categories)).toEqual({
      wordBank: {
        version: 2,
        language: 'en',
        categories: [...bank.categories, seats, furniture],
        neverTogether: [['fruits', 'hot-dog']],
      },
      report: reportWith({
        newCategories: [seats, furniture],
        skippedWords: [
          { category: 'Furniture', word: 'Chair', reason: 'duplicate', owner: 'Seats' },
        ],
        suggestedNeverTogether: [['furniture', 'seats']],
      }),
    });
  });

  it('suggests each pair of categories once, however many words are skipped between them, in either direction', () => {
    const categories = fileOf([
      { name: 'Pets', words: ['parrot', 'Dog', 'Cat', 'Hamster'], line: 1 },
      { name: 'Birds', words: ['Hamster', 'Owl'], line: 2 },
      { name: 'Pets', words: ['Sparrow'], line: 3 },
    ]);
    const pets = { id: 'pets', name: 'Pets', words: ['Dog', 'Cat', 'Hamster'] };
    const extendedBirds = {
      id: 'birds',
      name: 'Birds',
      words: ['Parrot', 'Robin', 'Sparrow', 'Owl'],
    };

    expect(mergeWordBank(birds, categories)).toEqual({
      wordBank: {
        version: 2,
        language: 'en',
        categories: [extendedBirds, pets],
        neverTogether: [],
      },
      report: reportWith({
        newCategories: [pets],
        extendedCategories: [{ id: 'birds', name: 'Birds', added: ['Owl'] }],
        skippedWords: [
          { category: 'Pets', word: 'parrot', reason: 'duplicate', owner: 'Birds' },
          { category: 'Birds', word: 'Hamster', reason: 'duplicate', owner: 'Pets' },
          { category: 'Pets', word: 'Sparrow', reason: 'duplicate', owner: 'Birds' },
        ],
        suggestedNeverTogether: [['pets', 'birds']],
      }),
    });
  });

  it('leaves out a new category with fewer than three words after the skips, and reports the words that survived', () => {
    const categories = fileOf([
      { name: 'Deck', words: ['Ace', '10 hearts', '9 hearts'], line: 1 },
      { name: 'Pair', words: ['Sock', 'Shoe'], line: 2 },
    ]);

    expect(mergeWordBank(bank, categories)).toEqual({
      wordBank: bank,
      report: reportWith({
        skippedWords: [
          { category: 'Deck', word: '10 hearts', reason: 'invalid' },
          { category: 'Deck', word: '9 hearts', reason: 'invalid' },
        ],
        droppedCategories: [
          { name: 'Deck', words: ['Ace'] },
          { name: 'Pair', words: ['Sock', 'Shoe'] },
        ],
      }),
    });
  });

  it('does not hold the words of a dropped category, so a later category can add them without a duplicate skip', () => {
    const categories = fileOf([
      { name: 'Deck', words: ['Ace', '10 hearts', '9 hearts'], line: 1 },
      { name: 'Cards', words: ['Ace', 'King', 'Queen'], line: 2 },
    ]);
    const cards = { id: 'cards', name: 'Cards', words: ['Ace', 'King', 'Queen'] };

    expect(mergeWordBank(bank, categories)).toEqual({
      wordBank: {
        version: 2,
        language: 'en',
        categories: [...bank.categories, cards],
        neverTogether: [['fruits', 'hot-dog']],
      },
      report: reportWith({
        newCategories: [cards],
        skippedWords: [
          { category: 'Deck', word: '10 hearts', reason: 'invalid' },
          { category: 'Deck', word: '9 hearts', reason: 'invalid' },
        ],
        droppedCategories: [{ name: 'Deck', words: ['Ace'] }],
      }),
    });
  });

  it('never drops a category the bank already holds, whatever its size', () => {
    const small = deepFreeze<WordBank>({
      version: 2,
      language: 'en',
      categories: [{ id: 'pair', name: 'Pair', words: ['Sock'] }],
      neverTogether: [],
    });
    const categories = fileOf([{ name: 'pair', words: ['Shoe'], line: 1 }]);

    expect(mergeWordBank(small, categories)).toEqual({
      wordBank: {
        version: 2,
        language: 'en',
        categories: [{ id: 'pair', name: 'Pair', words: ['Sock', 'Shoe'] }],
        neverTogether: [],
      },
      report: reportWith({
        extendedCategories: [{ id: 'pair', name: 'Pair', added: ['Shoe'] }],
      }),
    });
  });

  it('changes nothing when the same file is merged into its own result again', () => {
    const categories = fileOf([
      { name: 'Sci-Fi', words: ['Robot', 'Alien', 'Starship'], line: 1 },
      { name: 'fruits', words: ['Cherry', 'Apple'], line: 2 },
      { name: 'Hot Dog', words: ['Kielbasa', 'Pear', 'Corn Dog'], line: 3 },
      { name: 'Deck', words: ['Ace', '10 hearts', '9 hearts'], line: 4 },
      { name: 'Pair', words: ['Sock', 'Shoe'], line: 5 },
    ]);
    const once = mergeWordBank(bank, categories);
    const twice = mergeWordBank(once.wordBank, categories);

    expect(twice.wordBank).toEqual(once.wordBank);
    expect(twice.report.newCategories).toEqual([]);
    expect(twice.report.extendedCategories).toEqual([]);
  });

  it('leaves a real-sized bank valid under validateWordBank after a merge that drops a two-word category', () => {
    const categories = fileOf([
      { name: 'Sci-Fi', words: ['Robot', 'Alien', 'Starship', '10 hearts'], line: 1 },
      { name: 'Gadgets', words: ['Laser', 'Pear', 'Drone', 'Radar'], line: 2 },
      { name: 'Pair', words: ['Kayak', 'Canoe'], line: 3 },
    ]);
    const result = mergeWordBank(TEST_WORD_BANK, categories);

    expect(validateWordBank(result.wordBank)).toEqual({ ok: true, wordBank: result.wordBank });
  });
});
