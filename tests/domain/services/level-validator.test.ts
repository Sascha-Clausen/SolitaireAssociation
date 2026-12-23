import {
  validateLevelDefinition,
  type LevelValidationResult,
} from '@/domain/services/level-validator';
import {
  TEST_CARD_IDS,
  createRawLevel,
  createValidLevel,
  findRawCard,
  findRawCategory,
} from '@tests/support/fixtures/levels';

function expectIssue(result: LevelValidationResult, code: string, path?: string) {
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining(path === undefined ? { code } : { code, path }),
      ]),
    );
  }
}

describe('validateLevelDefinition', () => {
  it('accepts a complete, valid level and returns the typed definition', () => {
    const result = validateLevelDefinition(createValidLevel());

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.level.id).toBe('gen-custom-1');
      expect(result.level.name).toBe('Test Level');
      expect(result.level.moves).toBe(20);
      expect(result.level.foundationSlots).toBe(2);
      expect(result.level.categories.map((category) => category.id)).toEqual(['flowers', 'pets']);
      expect(result.level.cards).toHaveLength(6);
      expect(result.level.tableau).toHaveLength(3);
      expect(result.level.drawPile).toEqual(['word-flowers-rose', 'word-pets-dog']);
    }
  });

  it('accepts more categories than foundation slots', () => {
    const raw = createRawLevel();
    raw.foundationSlots = 1;

    expect(validateLevelDefinition(raw).ok).toBe(true);
  });

  it('accepts empty tableau columns', () => {
    const raw = createRawLevel();
    raw.tableau.push([]);

    expect(validateLevelDefinition(raw).ok).toBe(true);
  });

  it.each([null, undefined, [], 'level', 42])('rejects non-object input %p', (input) => {
    const result = validateLevelDefinition(input);

    expectIssue(result, 'LEVEL_NOT_OBJECT');
  });

  describe('level fields', () => {
    it('rejects an empty level ID', () => {
      const raw = createRawLevel();
      raw.id = '';

      expectIssue(validateLevelDefinition(raw), 'LEVEL_ID_INVALID', 'id');
    });

    it('rejects an empty level name', () => {
      const raw = createRawLevel();
      raw.name = '   ';

      expectIssue(validateLevelDefinition(raw), 'LEVEL_NAME_INVALID', 'name');
    });

    it.each([0, -1, 1.5, '20', null])('rejects invalid moves %p', (moves) => {
      const raw = createRawLevel();
      raw.moves = moves;

      expectIssue(validateLevelDefinition(raw), 'LEVEL_MOVES_INVALID', 'moves');
    });

    it.each([0, -1, 1.5, '2', null])('rejects invalid foundation slots %p', (slots) => {
      const raw = createRawLevel();
      raw.foundationSlots = slots;

      expectIssue(
        validateLevelDefinition(raw),
        'LEVEL_FOUNDATION_SLOTS_INVALID',
        'foundationSlots',
      );
    });

    it('rejects empty categories', () => {
      const raw = createRawLevel();
      raw.categories = [];

      expectIssue(validateLevelDefinition(raw), 'LEVEL_CATEGORIES_INVALID', 'categories');
    });

    it('rejects empty cards', () => {
      const raw = createRawLevel();
      raw.cards = [];

      expectIssue(validateLevelDefinition(raw), 'LEVEL_CARDS_INVALID', 'cards');
    });

    it('rejects empty tableau', () => {
      const raw = createRawLevel();
      raw.tableau = [];

      expectIssue(validateLevelDefinition(raw), 'LEVEL_TABLEAU_INVALID', 'tableau');
    });

    it('rejects an empty draw pile', () => {
      const raw = createRawLevel();
      raw.drawPile = [];

      expectIssue(validateLevelDefinition(raw), 'LEVEL_DRAW_PILE_EMPTY', 'drawPile');
    });

    it.each([
      ['categories', 'LEVEL_CATEGORIES_INVALID'],
      ['cards', 'LEVEL_CARDS_INVALID'],
      ['tableau', 'LEVEL_TABLEAU_INVALID'],
      ['drawPile', 'LEVEL_DRAW_PILE_INVALID'],
    ])('rejects a non-array %s', (field, code) => {
      const raw = createRawLevel();
      (raw as unknown as Record<string, unknown>)[field] = 'not-an-array';

      expectIssue(validateLevelDefinition(raw), code, field);
    });

    it('reports multiple independent problems together', () => {
      const raw = createRawLevel();
      raw.id = '';
      raw.moves = 0;

      const result = validateLevelDefinition(raw);

      expectIssue(result, 'LEVEL_ID_INVALID');
      expectIssue(result, 'LEVEL_MOVES_INVALID');
    });
  });

  describe('categories', () => {
    it('rejects a non-object category', () => {
      const raw = createRawLevel();
      raw.categories[0] = null as unknown as (typeof raw.categories)[number];

      expectIssue(validateLevelDefinition(raw), 'CATEGORY_INVALID', 'categories[0]');
    });

    it('rejects an invalid category ID', () => {
      const raw = createRawLevel();
      raw.categories[0].id = '';

      expectIssue(validateLevelDefinition(raw), 'CATEGORY_ID_INVALID', 'categories[0].id');
    });

    it('rejects duplicate category IDs', () => {
      const raw = createRawLevel();
      raw.categories[1].id = 'flowers';

      expectIssue(validateLevelDefinition(raw), 'CATEGORY_ID_DUPLICATE');
    });

    it('rejects an empty category name', () => {
      const raw = createRawLevel();
      raw.categories[0].name = '';

      expectIssue(validateLevelDefinition(raw), 'CATEGORY_NAME_INVALID', 'categories[0].name');
    });

    it('rejects duplicate category names', () => {
      const raw = createRawLevel();
      raw.categories[1].name = 'Flowers';

      expectIssue(validateLevelDefinition(raw), 'CATEGORY_NAME_DUPLICATE');
    });

    it.each([0, -1, 1.5, '2'])('rejects requiredCount %p', (requiredCount) => {
      const raw = createRawLevel();
      raw.categories[0].requiredCount = requiredCount;

      expectIssue(
        validateLevelDefinition(raw),
        'CATEGORY_REQUIRED_COUNT_INVALID',
        'categories[0].requiredCount',
      );
    });
  });

  describe('cards', () => {
    it('rejects a non-object card', () => {
      const raw = createRawLevel();
      raw.cards[0] = null as unknown as (typeof raw.cards)[number];

      expectIssue(validateLevelDefinition(raw), 'CARD_INVALID', 'cards[0]');
    });

    it('rejects an invalid card ID', () => {
      const raw = createRawLevel();
      raw.cards[0].id = '';

      expectIssue(validateLevelDefinition(raw), 'CARD_ID_INVALID', 'cards[0].id');
    });

    it('rejects duplicate card IDs', () => {
      const raw = createRawLevel();
      raw.cards[1].id = raw.cards[0].id;

      expectIssue(validateLevelDefinition(raw), 'CARD_ID_DUPLICATE');
    });

    it('rejects an invalid card type', () => {
      const raw = createRawLevel();
      raw.cards[0].type = 'joker';

      expectIssue(validateLevelDefinition(raw), 'CARD_TYPE_INVALID', 'cards[0].type');
    });

    it('rejects a reference to a missing category', () => {
      const raw = createRawLevel();
      raw.cards[1].categoryId = 'sports';

      expectIssue(validateLevelDefinition(raw), 'CARD_CATEGORY_UNKNOWN', 'cards[1].categoryId');
    });

    it('rejects an invalid card category ID', () => {
      const raw = createRawLevel();
      raw.cards[1].categoryId = '';

      expectIssue(validateLevelDefinition(raw), 'CATEGORY_ID_INVALID', 'cards[1].categoryId');
    });

    it('rejects an empty word text', () => {
      const raw = createRawLevel();
      findRawCard(raw, TEST_CARD_IDS.tulip).text = '';

      expectIssue(validateLevelDefinition(raw), 'CARD_TEXT_INVALID');
    });

    it('rejects an empty category card name', () => {
      const raw = createRawLevel();
      findRawCard(raw, TEST_CARD_IDS.categoryFlowers).name = '';

      expectIssue(validateLevelDefinition(raw), 'CARD_NAME_INVALID');
    });

    it('rejects a category card name that differs from its category', () => {
      const raw = createRawLevel();
      findRawCard(raw, TEST_CARD_IDS.categoryFlowers).name = 'Pets';

      expectIssue(validateLevelDefinition(raw), 'CARD_NAME_MISMATCH');
    });

    it('rejects duplicate word text case-insensitively', () => {
      const raw = createRawLevel();
      findRawCard(raw, TEST_CARD_IDS.cat).text = 'TULIP';

      expectIssue(validateLevelDefinition(raw), 'CARD_WORD_TEXT_DUPLICATE');
    });

    it.each(['yes', 1, null, undefined])('rejects a non-boolean faceUp value %p', (faceUp) => {
      const raw = createRawLevel();
      findRawCard(raw, TEST_CARD_IDS.tulip).faceUp = faceUp;

      expectIssue(validateLevelDefinition(raw), 'CARD_FACE_UP_INVALID');
    });
  });

  describe('category and card counts', () => {
    it('rejects a category with no category card', () => {
      const raw = createRawLevel();
      raw.cards = raw.cards.filter((card) => card.id !== TEST_CARD_IDS.categoryPets);
      raw.tableau[1] = [];

      expectIssue(validateLevelDefinition(raw), 'CATEGORY_CARD_MISSING');
    });

    it('rejects a category with more than one category card', () => {
      const raw = createRawLevel();
      raw.cards.push({
        id: 'category-flowers-extra',
        type: 'category',
        categoryId: 'flowers',
        name: 'Flowers',
        faceUp: false,
      });
      raw.drawPile.push('category-flowers-extra');

      expectIssue(validateLevelDefinition(raw), 'CATEGORY_CARD_DUPLICATE');
    });

    it('rejects a category with too few words', () => {
      const raw = createRawLevel();
      findRawCategory(raw, 'flowers').requiredCount = 3;

      expectIssue(validateLevelDefinition(raw), 'CATEGORY_WORD_COUNT_MISMATCH');
    });

    it('rejects a category with too many words', () => {
      const raw = createRawLevel();
      findRawCategory(raw, 'flowers').requiredCount = 1;

      expectIssue(validateLevelDefinition(raw), 'CATEGORY_WORD_COUNT_MISMATCH');
    });
  });

  describe('placement', () => {
    it('rejects a card that is never placed', () => {
      const raw = createRawLevel();
      raw.drawPile.pop();

      expectIssue(validateLevelDefinition(raw), 'CARD_UNPLACED');
    });

    it('rejects a card placed in more than one location', () => {
      const raw = createRawLevel();
      raw.drawPile.push(TEST_CARD_IDS.tulip);

      expectIssue(validateLevelDefinition(raw), 'CARD_PLACED_MULTIPLE_TIMES', 'drawPile[2]');
    });

    it('rejects a card placed twice in the same column', () => {
      const raw = createRawLevel();
      raw.tableau[0].push(TEST_CARD_IDS.tulip);

      expectIssue(validateLevelDefinition(raw), 'CARD_PLACED_MULTIPLE_TIMES');
    });

    it('rejects an unknown card ID in a location', () => {
      const raw = createRawLevel();
      raw.drawPile.push('missing-card');

      expectIssue(validateLevelDefinition(raw), 'CARD_PLACED_UNKNOWN', 'drawPile[2]');
    });

    it('rejects an invalid card ID in a location', () => {
      const raw = createRawLevel();
      raw.drawPile.push('');

      expectIssue(validateLevelDefinition(raw), 'CARD_ID_INVALID', 'drawPile[2]');
    });

    it('rejects an invalid card ID in a tableau column', () => {
      const raw = createRawLevel();
      raw.tableau[0].push('');

      expectIssue(validateLevelDefinition(raw), 'CARD_ID_INVALID', 'tableau[0][2]');
    });

    it('rejects a tableau entry that is not an array', () => {
      const raw = createRawLevel();
      raw.tableau[0] = null as unknown as unknown[];

      expectIssue(validateLevelDefinition(raw), 'TABLEAU_COLUMN_INVALID', 'tableau[0]');
    });
  });

  describe('face state', () => {
    it('rejects a face-up draw pile card', () => {
      const raw = createRawLevel();
      findRawCard(raw, TEST_CARD_IDS.rose).faceUp = true;

      expectIssue(validateLevelDefinition(raw), 'DRAW_PILE_CARD_FACE_UP');
    });

    it('rejects a face-down top tableau card', () => {
      const raw = createRawLevel();
      findRawCard(raw, TEST_CARD_IDS.categoryPets).faceUp = false;

      expectIssue(validateLevelDefinition(raw), 'TABLEAU_TOP_CARD_FACE_DOWN');
    });

    it('rejects a face-up card below a face-down card', () => {
      const raw = createRawLevel();
      findRawCard(raw, TEST_CARD_IDS.categoryFlowers).faceUp = true;
      findRawCard(raw, TEST_CARD_IDS.tulip).faceUp = false;

      expectIssue(validateLevelDefinition(raw), 'TABLEAU_FACE_UP_BELOW_FACE_DOWN');
    });

    it('rejects a face-up category card that is not the top of its column', () => {
      const raw = createRawLevel();
      findRawCard(raw, TEST_CARD_IDS.categoryFlowers).faceUp = true;

      expectIssue(validateLevelDefinition(raw), 'TABLEAU_CATEGORY_NOT_TOP');
    });
  });
});
