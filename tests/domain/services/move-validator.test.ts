import type { GameAction, ValidatedGameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { gameReducer } from '@/domain/services/game-reducer';
import { isGameActionValid, validateGameAction } from '@/domain/services/move-validator';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import {
  categoryCardId,
  cardId,
  categoryId,
  createFixture,
  setCardFaceUp,
  wordCardId,
} from '@tests/support/fixtures/engine';
import { isMoveRejection } from '@/domain/models/game-action';
import { createEmptyFoundationSlot } from '@/domain/entities/foundation-slot';
import { createEngineFixture } from '@tests/support/fixtures/engine';
import { withSavedWords } from '@tests/support/fixtures/saved-words';
import { BLUE, COLORS, createStuckFixture, STUCK_SPEC } from '@tests/support/fixtures/stuck';

const SPEC = {
  id: 'level-validator',
  moves: 20,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
    { id: 'colors', name: 'Colors', words: ['Red'] },
  ],
  tableau: [
    [wordCardId('flowers', 'Tulip'), categoryCardId('flowers')],
    [wordCardId('pets', 'Dog'), categoryCardId('pets')],
    [],
    [categoryCardId('colors'), wordCardId('colors', 'Red')],
  ],
  drawPile: [wordCardId('flowers', 'Rose'), wordCardId('pets', 'Cat')],
} as const;

/** Column 0 holds a partial flowers category stack (Tulip, Rose, then the cap) on a face-down Cat. */
const STACK_SPEC = {
  id: 'level-validator-stack',
  moves: 20,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose', 'Daisy'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [
    [
      wordCardId('pets', 'Cat'),
      wordCardId('flowers', 'Tulip'),
      wordCardId('flowers', 'Rose'),
      categoryCardId('flowers'),
    ],
    [wordCardId('pets', 'Dog'), categoryCardId('pets')],
  ],
  drawPile: [wordCardId('flowers', 'Daisy')],
  faceUp: {
    [wordCardId('flowers', 'Tulip')]: true,
    [wordCardId('flowers', 'Rose')]: true,
  },
} as const;

const catFlowers = cardId(categoryCardId('flowers'));
const catPets = cardId(categoryCardId('pets'));
const catColors = cardId(categoryCardId('colors'));
const tulip = cardId(wordCardId('flowers', 'Tulip'));
const rose = cardId(wordCardId('flowers', 'Rose'));
const dog = cardId(wordCardId('pets', 'Dog'));
const cat = cardId(wordCardId('pets', 'Cat'));
const red = cardId(wordCardId('colors', 'Red'));

function expectAccepted(state: GameState, action: GameAction): ValidatedGameAction {
  const result = validateGameAction(state, action);
  expect(result.ok).toBe(true);
  if (!result.ok) {
    throw new Error(`Expected acceptance but got ${result.rejection.code}.`);
  }
  return result.action;
}

function expectValidAction(
  state: GameState,
  action: GameAction,
  expected: ValidatedGameAction,
): void {
  expect(expectAccepted(state, action)).toEqual(expected);
}

function expectRejected(state: GameState, action: GameAction, code: string): void {
  const result = validateGameAction(state, action);
  expect(result.ok).toBe(false);
  if (!result.ok) {
    expect(result.rejection.code).toBe(code);
  }
}

function apply(state: GameState, action: GameAction): GameState {
  const validated = expectAccepted(state, action);
  return gameReducer(state, validated).state;
}

describe('validateGameAction', () => {
  describe('status and move budget', () => {
    const { level, state } = createFixture(SPEC);
    const completed = {
      ...state,
      status: GAME_STATUS.LEVEL_COMPLETED,
      completedCategoryIds: level.categories.map((category) => category.id),
    };
    const outOfMoves = { ...state, status: GAME_STATUS.OUT_OF_MOVES, movesRemaining: 0 };
    const playingAtZero = { ...state, movesRemaining: 0 };

    it('rejects gameplay actions after level completion', () => {
      expectRejected(completed, { type: 'DRAW_CARD' }, 'LEVEL_COMPLETED');
      expectRejected(
        completed,
        { type: 'MOVE_TABLEAU_STACK', fromColumnIndex: 0, cardId: catFlowers, toColumnIndex: 2 },
        'LEVEL_COMPLETED',
      );
      expectRejected(
        completed,
        { type: 'ACTIVATE_CATEGORY', cardId: catFlowers, slotIndex: 0 },
        'LEVEL_COMPLETED',
      );
      expectRejected(
        completed,
        { type: 'ASSIGN_WORD', cardId: tulip, slotIndex: 0 },
        'LEVEL_COMPLETED',
      );
      expectRejected(completed, { type: 'GRANT_MOVES', amount: 5 }, 'LEVEL_COMPLETED');
    });

    it('rejects gameplay actions when out of moves', () => {
      expectRejected(outOfMoves, { type: 'DRAW_CARD' }, 'OUT_OF_MOVES');
      expectRejected(
        outOfMoves,
        { type: 'MOVE_TABLEAU_STACK', fromColumnIndex: 0, cardId: catFlowers, toColumnIndex: 2 },
        'OUT_OF_MOVES',
      );
      expectRejected(
        outOfMoves,
        { type: 'ACTIVATE_CATEGORY', cardId: catFlowers, slotIndex: 0 },
        'OUT_OF_MOVES',
      );
      expectRejected(
        outOfMoves,
        { type: 'ASSIGN_WORD', cardId: tulip, slotIndex: 0 },
        'OUT_OF_MOVES',
      );
    });

    it('rejects gameplay actions at zero moves even when status is stale', () => {
      expectRejected(playingAtZero, { type: 'DRAW_CARD' }, 'NO_MOVES_REMAINING');
    });
  });

  describe('MOVE_TABLEAU_STACK', () => {
    const { state } = createFixture(SPEC);

    it('accepts a multi-card stack onto an empty column', () => {
      expectValidAction(
        setCardFaceUp(state, tulip, true),
        {
          type: 'MOVE_TABLEAU_STACK',
          fromColumnIndex: 0,
          cardId: tulip,
          toColumnIndex: 2,
        },
        {
          type: 'MOVE_TABLEAU_STACK',
          fromColumnIndex: 0,
          cardIndex: 0,
          stack: [tulip, catFlowers],
          toColumnIndex: 2,
        },
      );
    });

    it('accepts a single top card onto a same-category column', () => {
      expectValidAction(
        state,
        {
          type: 'MOVE_TABLEAU_STACK',
          fromColumnIndex: 0,
          cardId: catFlowers,
          toColumnIndex: 2,
        },
        {
          type: 'MOVE_TABLEAU_STACK',
          fromColumnIndex: 0,
          cardIndex: 1,
          stack: [catFlowers],
          toColumnIndex: 2,
        },
      );
    });

    it('rejects the same column', () => {
      expectRejected(
        state,
        { type: 'MOVE_TABLEAU_STACK', fromColumnIndex: 0, cardId: catFlowers, toColumnIndex: 0 },
        'SAME_COLUMN',
      );
    });

    it('rejects a different category destination', () => {
      expectRejected(
        state,
        { type: 'MOVE_TABLEAU_STACK', fromColumnIndex: 0, cardId: catFlowers, toColumnIndex: 1 },
        'DESTINATION_CATEGORY_MISMATCH',
      );
    });

    it('rejects a face-down card', () => {
      expectRejected(
        state,
        { type: 'MOVE_TABLEAU_STACK', fromColumnIndex: 1, cardId: dog, toColumnIndex: 2 },
        'CARD_NOT_FACE_UP',
      );
    });

    it('rejects missing columns and unknown cards', () => {
      expectRejected(
        state,
        { type: 'MOVE_TABLEAU_STACK', fromColumnIndex: 9, cardId: tulip, toColumnIndex: 2 },
        'COLUMN_NOT_FOUND',
      );
      expectRejected(
        state,
        { type: 'MOVE_TABLEAU_STACK', fromColumnIndex: 0, cardId: catFlowers, toColumnIndex: 9 },
        'COLUMN_NOT_FOUND',
      );
      expectRejected(
        state,
        {
          type: 'MOVE_TABLEAU_STACK',
          fromColumnIndex: 0,
          cardId: cardId('word-unknown'),
          toColumnIndex: 2,
        },
        'CARD_UNKNOWN',
      );
    });
  });

  describe('MOVE_TABLEAU_STACK from a same-category run', () => {
    /** Column 0 is a flowers run: Tulip, then Rose on top. Column 1 is a face-up flowers word. */
    const RUN_SPEC = {
      id: 'level-validator-run',
      moves: 20,
      foundationSlots: 1,
      categories: [
        { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose', 'Daisy'] },
        { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
      ],
      tableau: [
        [wordCardId('flowers', 'Tulip'), wordCardId('flowers', 'Rose')],
        [wordCardId('flowers', 'Daisy')],
        [wordCardId('pets', 'Dog'), categoryCardId('pets')],
      ],
      drawPile: [categoryCardId('flowers'), wordCardId('pets', 'Cat')],
      faceUp: {
        [wordCardId('flowers', 'Tulip')]: true,
        [wordCardId('flowers', 'Rose')]: true,
        [wordCardId('flowers', 'Daisy')]: true,
      },
    } as const;

    it('a click on the top word of a same-category run moves the whole run', () => {
      const { state: run } = createFixture(RUN_SPEC);

      expectValidAction(
        run,
        { type: 'MOVE_TABLEAU_STACK', fromColumnIndex: 0, cardId: rose, toColumnIndex: 1 },
        {
          type: 'MOVE_TABLEAU_STACK',
          fromColumnIndex: 0,
          cardIndex: 0,
          stack: [tulip, rose],
          toColumnIndex: 1,
        },
      );
    });

    it('a run stops at a face-up card of another category below it', () => {
      const { state: mixed } = createFixture({
        id: 'level-validator-run-mixed',
        moves: 20,
        foundationSlots: 1,
        categories: [
          { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose', 'Daisy'] },
          { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
        ],
        tableau: [
          [
            wordCardId('pets', 'Dog'),
            wordCardId('flowers', 'Tulip'),
            wordCardId('flowers', 'Rose'),
          ],
          [wordCardId('flowers', 'Daisy')],
          [categoryCardId('pets'), wordCardId('pets', 'Cat')],
        ],
        drawPile: [categoryCardId('flowers')],
        faceUp: {
          [wordCardId('pets', 'Dog')]: true,
          [wordCardId('flowers', 'Tulip')]: true,
          [wordCardId('flowers', 'Rose')]: true,
          [wordCardId('flowers', 'Daisy')]: true,
        },
      });

      expectValidAction(
        mixed,
        { type: 'MOVE_TABLEAU_STACK', fromColumnIndex: 0, cardId: rose, toColumnIndex: 1 },
        {
          type: 'MOVE_TABLEAU_STACK',
          fromColumnIndex: 0,
          cardIndex: 1,
          stack: [tulip, rose],
          toColumnIndex: 1,
        },
      );
    });
  });

  describe('category cards cap their run (docs/game-rules.md §6.3)', () => {
    /**
     * Column 0: Tulip under the Flowers cap. Column 1: Rose, a flowers word top. Column 2: empty.
     * Column 3: a lone Pets cap. The waste top is Daisy after one draw; the draw pile then holds Dog.
     */
    const CAP_SPEC = {
      id: 'level-validator-cap',
      moves: 20,
      foundationSlots: 2,
      categories: [
        { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose', 'Daisy'] },
        { id: 'pets', name: 'Pets', words: ['Dog'] },
      ],
      tableau: [
        [wordCardId('flowers', 'Tulip'), categoryCardId('flowers')],
        [wordCardId('flowers', 'Rose')],
        [],
        [categoryCardId('pets')],
      ],
      drawPile: [wordCardId('pets', 'Dog'), wordCardId('flowers', 'Daisy')],
      faceUp: {
        [wordCardId('flowers', 'Tulip')]: true,
        [categoryCardId('flowers')]: true,
      },
    } as const;
    const { state: capBoard } = createFixture(CAP_SPEC);
    const withDaisy = apply(capBoard, { type: 'DRAW_CARD' });

    it.each([
      [
        'a word stack onto its own cap',
        { type: 'MOVE_TABLEAU_STACK', fromColumnIndex: 1, cardId: rose, toColumnIndex: 0 },
        withDaisy,
      ],
      [
        'a waste word onto its own cap',
        { type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: 0 },
        withDaisy,
      ],
    ] as const)('rejects %s', (_name, action, state) => {
      expectRejected(state, action, 'DESTINATION_TOP_IS_CATEGORY');
    });

    it.each([
      ['a capped run onto a same-category word top', 1],
      ['a capped run onto an empty column', 2],
    ] as const)('accepts %s as one move', (_name, toColumnIndex) => {
      for (const selected of [tulip, catFlowers]) {
        expectValidAction(
          capBoard,
          { type: 'MOVE_TABLEAU_STACK', fromColumnIndex: 0, cardId: selected, toColumnIndex },
          {
            type: 'MOVE_TABLEAU_STACK',
            fromColumnIndex: 0,
            cardIndex: 0,
            stack: [tulip, catFlowers],
            toColumnIndex,
          },
        );
      }
    });
  });

  describe('MOVE_WASTE_TO_TABLEAU', () => {
    const { state: initial } = createFixture(SPEC);
    const afterDraw = apply(initial, { type: 'DRAW_CARD' });

    it('rejects the top waste card onto its own category card (a cap)', () => {
      expectRejected(
        afterDraw,
        { type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: 1 },
        'DESTINATION_TOP_IS_CATEGORY',
      );
    });

    it('accepts the top waste card onto an empty column', () => {
      expectValidAction(
        afterDraw,
        { type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: 2 },
        {
          type: 'MOVE_WASTE_TO_TABLEAU',
          cardId: cat,
          toColumnIndex: 2,
        },
      );
    });

    it('rejects a different category destination', () => {
      expectRejected(
        afterDraw,
        { type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: 0 },
        'DESTINATION_CATEGORY_MISMATCH',
      );
    });

    it('rejects an empty waste pile and a missing column', () => {
      expectRejected(
        initial,
        { type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: 2 },
        'WASTE_PILE_EMPTY',
      );
      expectRejected(
        afterDraw,
        { type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: 9 },
        'COLUMN_NOT_FOUND',
      );
    });

    it('rejects an unknown top waste card', () => {
      const withUnknownWaste = { ...afterDraw, wastePile: [cardId('word-unknown')] };

      expectRejected(
        withUnknownWaste,
        { type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: 2 },
        'CARD_UNKNOWN',
      );
    });
  });

  describe('DRAW_CARD', () => {
    const { state } = createFixture(SPEC);

    it('accepts a draw and reports the top draw-pile card', () => {
      expectValidAction(state, { type: 'DRAW_CARD' }, { type: 'DRAW_CARD', cardId: cat });
    });

    it('rejects an empty draw pile', () => {
      expectRejected({ ...state, drawPile: [] }, { type: 'DRAW_CARD' }, 'DRAW_PILE_EMPTY');
    });

    it('rejects an unknown next draw-pile card', () => {
      expectRejected(
        { ...state, drawPile: [cardId('word-unknown')] },
        { type: 'DRAW_CARD' },
        'CARD_UNKNOWN',
      );
    });
  });

  describe('RECYCLE_WASTE', () => {
    const { state } = createFixture(SPEC);

    it('rejects recycling while the draw pile is not empty', () => {
      expectRejected(state, { type: 'RECYCLE_WASTE' }, 'DRAW_PILE_NOT_EMPTY');
    });

    it('rejects recycling empty piles', () => {
      expectRejected(
        { ...state, drawPile: [], wastePile: [] },
        { type: 'RECYCLE_WASTE' },
        'WASTE_PILE_EMPTY',
      );
    });

    it('accepts recycling when the draw pile is empty and the waste is not', () => {
      const recyclable = { ...state, drawPile: [], wastePile: [cat, rose] };

      expectValidAction(
        recyclable,
        { type: 'RECYCLE_WASTE' },
        {
          type: 'RECYCLE_WASTE',
          cardIds: [cat, rose],
        },
      );
    });
  });

  describe('ACTIVATE_CATEGORY', () => {
    const { state } = createFixture(SPEC);

    it('accepts an accessible category card', () => {
      expectValidAction(
        state,
        { type: 'ACTIVATE_CATEGORY', cardId: catFlowers, slotIndex: 0 },
        {
          type: 'ACTIVATE_CATEGORY',
          cardId: catFlowers,
          categoryId: categoryId('flowers'),
          slotIndex: 0,
          source: { kind: 'tableau', columnIndex: 0, cardIndex: 1 },
        },
      );
    });

    it('accepts a category card from the waste pile', () => {
      const withWaste = {
        ...state,
        tableau: state.tableau.map((column, index) =>
          index === 0 ? column.filter((id) => id !== catFlowers) : column,
        ),
        wastePile: [catFlowers],
      };

      expect(
        expectAccepted(withWaste, {
          type: 'ACTIVATE_CATEGORY',
          cardId: catFlowers,
          slotIndex: 0,
        }),
      ).toEqual({
        type: 'ACTIVATE_CATEGORY',
        cardId: catFlowers,
        categoryId: categoryId('flowers'),
        slotIndex: 0,
        source: { kind: 'wastePile' },
      });
    });

    it('rejects a word card', () => {
      expectRejected(
        state,
        { type: 'ACTIVATE_CATEGORY', cardId: red, slotIndex: 0 },
        'CARD_NOT_CATEGORY',
      );
    });

    it('rejects an unknown card', () => {
      expectRejected(
        state,
        { type: 'ACTIVATE_CATEGORY', cardId: cardId('category-unknown'), slotIndex: 0 },
        'CARD_UNKNOWN',
      );
    });

    it('rejects a face-down category card and one covered by another category', () => {
      expectRejected(
        state,
        { type: 'ACTIVATE_CATEGORY', cardId: catColors, slotIndex: 0 },
        'CARD_NOT_ACCESSIBLE',
      );

      const { state: stacked } = createFixture(STACK_SPEC);
      const mixed = setCardFaceUp(
        {
          ...stacked,
          tableau: stacked.tableau.map((column, index) =>
            index === 0 ? [...column, dog] : column,
          ),
        },
        dog,
        true,
      );
      expectRejected(
        mixed,
        { type: 'ACTIVATE_CATEGORY', cardId: catFlowers, slotIndex: 0 },
        'CARD_NOT_ACCESSIBLE',
      );
    });

    it('activates a category stack as one move and flips the exposed card', () => {
      const { state: stacked } = createFixture(STACK_SPEC);

      const next = apply(stacked, { type: 'ACTIVATE_CATEGORY', cardId: catFlowers, slotIndex: 0 });

      expect(next.tableau[0]).toEqual([cat]);
      expect(next.cards[cat].faceUp).toBe(true);
      expect(next.foundation[0]).toEqual({
        categoryCardId: catFlowers,
        assignedWordIds: [tulip, rose],
      });
      expect(next.movesRemaining).toBe(stacked.movesRemaining - 1);
      expect(next.completedCategoryIds).toEqual([]);
    });

    it('rejects a missing or occupied slot', () => {
      expectRejected(
        state,
        { type: 'ACTIVATE_CATEGORY', cardId: catFlowers, slotIndex: 9 },
        'SLOT_NOT_FOUND',
      );

      const activated = apply(state, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catFlowers,
        slotIndex: 0,
      });
      expectRejected(
        activated,
        { type: 'ACTIVATE_CATEGORY', cardId: catPets, slotIndex: 0 },
        'SLOT_OCCUPIED',
      );
    });

    it('rejects a completed category', () => {
      const completed = { ...state, completedCategoryIds: [categoryId('flowers')] };
      expectRejected(
        completed,
        { type: 'ACTIVATE_CATEGORY', cardId: catFlowers, slotIndex: 0 },
        'CATEGORY_ALREADY_COMPLETED',
      );
    });
  });

  describe('ASSIGN_WORD', () => {
    const { state: initial } = createFixture(SPEC);
    const flowersActive = apply(initial, {
      type: 'ACTIVATE_CATEGORY',
      cardId: catFlowers,
      slotIndex: 0,
    });
    const petsActive = apply(initial, {
      type: 'ACTIVATE_CATEGORY',
      cardId: catPets,
      slotIndex: 0,
    });

    it('accepts a correct assignment from the tableau', () => {
      expect(
        expectAccepted(flowersActive, { type: 'ASSIGN_WORD', cardId: tulip, slotIndex: 0 }),
      ).toEqual({
        type: 'ASSIGN_WORD',
        cardId: tulip,
        categoryId: categoryId('flowers'),
        slotCategoryId: categoryId('flowers'),
        slotIndex: 0,
        source: { kind: 'tableau', columnIndex: 0, cardIndex: 0 },
        matchesCategory: true,
      });
    });

    it('accepts an incorrect association as a valid attempt', () => {
      const action = expectAccepted(flowersActive, {
        type: 'ASSIGN_WORD',
        cardId: red,
        slotIndex: 0,
      });

      expect(action).toMatchObject({
        type: 'ASSIGN_WORD',
        cardId: red,
        categoryId: categoryId('colors'),
        slotCategoryId: categoryId('flowers'),
        matchesCategory: false,
      });
    });

    it('accepts a correct assignment from the waste pile', () => {
      const drawn = apply(petsActive, { type: 'DRAW_CARD' });

      expect(
        expectAccepted(drawn, { type: 'ASSIGN_WORD', cardId: cat, slotIndex: 0 }),
      ).toMatchObject({
        type: 'ASSIGN_WORD',
        cardId: cat,
        source: { kind: 'wastePile' },
        matchesCategory: true,
      });
    });

    it('rejects a category card', () => {
      expectRejected(
        flowersActive,
        { type: 'ASSIGN_WORD', cardId: catPets, slotIndex: 0 },
        'CARD_NOT_WORD',
      );
    });

    it('rejects an unknown card', () => {
      expectRejected(
        flowersActive,
        { type: 'ASSIGN_WORD', cardId: cardId('word-unknown'), slotIndex: 0 },
        'CARD_UNKNOWN',
      );
    });

    it('rejects a card that is not accessible', () => {
      expectRejected(
        flowersActive,
        { type: 'ASSIGN_WORD', cardId: rose, slotIndex: 0 },
        'CARD_NOT_ACCESSIBLE',
      );
    });

    it('rejects an empty or missing slot', () => {
      expectRejected(
        flowersActive,
        { type: 'ASSIGN_WORD', cardId: tulip, slotIndex: 1 },
        'SLOT_EMPTY',
      );
      expectRejected(
        flowersActive,
        { type: 'ASSIGN_WORD', cardId: tulip, slotIndex: 9 },
        'SLOT_NOT_FOUND',
      );
    });

    it('rejects a full category', () => {
      const full = {
        ...flowersActive,
        foundation: [
          {
            categoryCardId: catFlowers,
            assignedWordIds: [tulip, rose],
          },
          { categoryCardId: null, assignedWordIds: [] },
        ],
      };

      expectRejected(
        full,
        { type: 'ASSIGN_WORD', cardId: tulip, slotIndex: 0 },
        'CATEGORY_ALREADY_FULL',
      );
    });

    it('rejects an already completed category', () => {
      const completed = {
        ...flowersActive,
        completedCategoryIds: [categoryId('flowers')],
      };

      expectRejected(
        completed,
        { type: 'ASSIGN_WORD', cardId: tulip, slotIndex: 0 },
        'CATEGORY_ALREADY_COMPLETED',
      );
    });
  });

  describe('ASSIGN_WORD with a word stack', () => {
    /** Column 0 holds a flowers word stack (Tulip, then Rose on top) over a pets word. */
    const WORD_STACK_SPEC = {
      id: 'level-validator-word-stack',
      moves: 20,
      foundationSlots: 1,
      categories: [
        { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose', 'Daisy'] },
        { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
      ],
      tableau: [
        [wordCardId('pets', 'Cat'), wordCardId('flowers', 'Tulip'), wordCardId('flowers', 'Rose')],
        [categoryCardId('pets'), categoryCardId('flowers')],
      ],
      drawPile: [wordCardId('flowers', 'Daisy'), wordCardId('pets', 'Dog')],
      faceUp: {
        [categoryCardId('flowers')]: true,
        [wordCardId('flowers', 'Tulip')]: true,
        [wordCardId('flowers', 'Rose')]: true,
      },
    } as const;

    const { state: wordStacked } = createFixture(WORD_STACK_SPEC);
    const flowersActive = apply(wordStacked, {
      type: 'ACTIVATE_CATEGORY',
      cardId: catFlowers,
      slotIndex: 0,
    });

    it('accepts a same-category word stack from the tableau as one assignment', () => {
      expectValidAction(
        flowersActive,
        { type: 'ASSIGN_WORD', cardId: tulip, slotIndex: 0 },
        {
          type: 'ASSIGN_WORD',
          cardId: tulip,
          categoryId: categoryId('flowers'),
          slotCategoryId: categoryId('flowers'),
          slotIndex: 0,
          source: { kind: 'tableau', columnIndex: 0, cardIndex: 1 },
          matchesCategory: true,
          stackWordIds: [tulip, rose],
        },
      );
    });
  });

  describe('GRANT_MOVES', () => {
    const { state } = createFixture(SPEC);

    it('accepts a positive integer while playing', () => {
      expectValidAction(
        state,
        { type: 'GRANT_MOVES', amount: 5 },
        {
          type: 'GRANT_MOVES',
          amount: 5,
        },
      );
    });

    it('accepts a positive integer while out of moves', () => {
      const outOfMoves = { ...state, status: GAME_STATUS.OUT_OF_MOVES, movesRemaining: 0 };

      expectValidAction(
        outOfMoves,
        { type: 'GRANT_MOVES', amount: 5 },
        {
          type: 'GRANT_MOVES',
          amount: 5,
        },
      );
    });

    it('rejects zero, negative, and fractional amounts', () => {
      expectRejected(state, { type: 'GRANT_MOVES', amount: 0 }, 'INVALID_MOVE_AMOUNT');
      expectRejected(state, { type: 'GRANT_MOVES', amount: -1 }, 'INVALID_MOVE_AMOUNT');
      expectRejected(state, { type: 'GRANT_MOVES', amount: 1.5 }, 'INVALID_MOVE_AMOUNT');
    });
  });

  describe('isGameActionValid', () => {
    const { state } = createFixture(SPEC);

    it('reports true for an accepted action', () => {
      expect(isGameActionValid(state, { type: 'DRAW_CARD' })).toBe(true);
    });

    it('reports false for a rejected action', () => {
      expect(isGameActionValid({ ...state, drawPile: [] }, { type: 'DRAW_CARD' })).toBe(false);
    });
  });
});

describe('SEND_BACK_CATEGORY (docs/game-rules.md §8.6)', () => {
  const sendBack: GameAction = { type: 'SEND_BACK_CATEGORY', slotIndex: 0 };

  function expectRejection(state: GameState, action: GameAction, code: string): void {
    const result = validateGameAction(state, action);
    expect(result.ok ? 'accepted' : result.rejection.code).toBe(code);
  }

  it('accepts an occupied slot of a stuck game, with its card and words', () => {
    const { state } = createStuckFixture();

    expect(validateGameAction(state, sendBack)).toEqual({
      ok: true,
      action: {
        type: 'SEND_BACK_CATEGORY',
        slotIndex: 0,
        cardId: cardId(COLORS),
        wordIds: [cardId(BLUE)],
      },
    });
  });

  it('rejects while the game is not stuck', () => {
    expectRejection(createFixture(STUCK_SPEC).state, sendBack, 'NOT_STUCK');
    expect(isMoveRejection('NOT_STUCK')).toBe(true);
  });

  it('rejects a slot that does not exist', () => {
    expectRejection(
      createStuckFixture().state,
      { type: 'SEND_BACK_CATEGORY', slotIndex: 5 },
      'SLOT_NOT_FOUND',
    );
  });

  it('rejects an empty slot', () => {
    // A second, empty slot; no category card can be reached to fill it.
    const { state } = createStuckFixture();
    const stuck: GameState = {
      ...state,
      tableau: state.tableau.map((column) => column.slice(-1)),
      drawPile: [],
      foundation: [...state.foundation, createEmptyFoundationSlot()],
    };

    expectRejection(stuck, { type: 'SEND_BACK_CATEGORY', slotIndex: 1 }, 'SLOT_EMPTY');
  });

  it('rejects when no moves remain', () => {
    const { state } = createStuckFixture();

    expectRejection(
      { ...state, movesRemaining: 0, status: GAME_STATUS.OUT_OF_MOVES },
      sendBack,
      'OUT_OF_MOVES',
    );
  });

  it('gives an activation the saved words of its card', () => {
    const flowers = cardId(categoryCardId('flowers'));
    const rose = cardId(wordCardId('flowers', 'Rose'));
    const state = withSavedWords(createEngineFixture().state, flowers, [rose]);

    const result = validateGameAction(state, {
      type: 'ACTIVATE_CATEGORY',
      cardId: flowers,
      slotIndex: 0,
    });

    expect(result.ok && result.action).toMatchObject({ savedWordIds: [rose] });
  });

  it('gives an activation no saved words for a card without any', () => {
    const result = validateGameAction(createEngineFixture().state, {
      type: 'ACTIVATE_CATEGORY',
      cardId: cardId(categoryCardId('flowers')),
      slotIndex: 0,
    });

    expect(result.ok).toBe(true);
    expect(result.ok && result.action).not.toHaveProperty('savedWordIds');
  });
});
