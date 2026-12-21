import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import { validateGameState } from '@/domain/services/game-state-validator';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import {
  categoryCardId,
  cardId,
  categoryId,
  createFixture,
  setCardFaceUp,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import { createEngineFixture } from '@tests/support/fixtures/engine';
import { deepFreeze } from '@tests/support/fixtures/deep-freeze';
import { play } from '@tests/support/fixtures/locks';
import { withSavedWords } from '@tests/support/fixtures/saved-words';
import { BLUE, COLORS, createStuckFixture } from '@tests/support/fixtures/stuck';

const REDUCER_SPEC: LevelSpec = {
  id: 'level-reducer',
  moves: 10,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
    { id: 'colors', name: 'Colors', words: ['Red'] },
  ],
  tableau: [
    [wordCardId('flowers', 'Tulip'), categoryCardId('flowers')],
    [wordCardId('pets', 'Dog'), categoryCardId('pets')],
    [wordCardId('colors', 'Red'), categoryCardId('colors')],
    [],
  ],
  drawPile: [wordCardId('flowers', 'Rose'), wordCardId('pets', 'Cat')],
};

const STACK_SPEC: LevelSpec = {
  id: 'level-reducer-stack',
  moves: 10,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [
    [wordCardId('flowers', 'Tulip'), wordCardId('flowers', 'Rose')],
    [],
    [categoryCardId('flowers')],
    [categoryCardId('pets'), wordCardId('pets', 'Dog')],
  ],
  drawPile: [wordCardId('pets', 'Cat')],
  faceUp: {
    [wordCardId('flowers', 'Tulip')]: true,
    [wordCardId('flowers', 'Rose')]: true,
  },
};

const FLIP_SPEC: LevelSpec = {
  id: 'level-reducer-flip',
  moves: 10,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [
    [wordCardId('flowers', 'Rose'), wordCardId('flowers', 'Tulip'), categoryCardId('flowers')],
    [wordCardId('pets', 'Dog'), categoryCardId('pets')],
  ],
  drawPile: [wordCardId('pets', 'Cat')],
};

const WASTE_CATEGORY_SPEC: LevelSpec = {
  id: 'level-reducer-waste-category',
  moves: 10,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'colors', name: 'Colors', words: ['Red'] },
  ],
  tableau: [
    [wordCardId('flowers', 'Tulip'), categoryCardId('flowers')],
    [wordCardId('colors', 'Red')],
  ],
  drawPile: [wordCardId('flowers', 'Rose'), categoryCardId('colors')],
};

const TWO_CATEGORY_SPEC: LevelSpec = {
  id: 'level-reducer-two-categories',
  moves: 10,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [
    [wordCardId('flowers', 'Tulip'), categoryCardId('flowers')],
    [wordCardId('pets', 'Dog'), categoryCardId('pets')],
    [],
  ],
  drawPile: [wordCardId('flowers', 'Rose'), wordCardId('pets', 'Cat')],
};

/** Column 0 holds the whole flowers category as one category stack: its words under the cap. */
const FULL_STACK_SPEC: LevelSpec = {
  id: 'level-reducer-full-stack',
  moves: 10,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog'] },
  ],
  tableau: [
    [wordCardId('flowers', 'Tulip'), wordCardId('flowers', 'Rose'), categoryCardId('flowers')],
    [categoryCardId('pets')],
  ],
  drawPile: [wordCardId('pets', 'Dog')],
  faceUp: {
    [categoryCardId('flowers')]: true,
    [wordCardId('flowers', 'Tulip')]: true,
    [wordCardId('flowers', 'Rose')]: true,
  },
};

const catFlowers = cardId(categoryCardId('flowers'));
const catPets = cardId(categoryCardId('pets'));
const catColors = cardId(categoryCardId('colors'));
const tulip = cardId(wordCardId('flowers', 'Tulip'));
const rose = cardId(wordCardId('flowers', 'Rose'));
const dog = cardId(wordCardId('pets', 'Dog'));
const cat = cardId(wordCardId('pets', 'Cat'));
const red = cardId(wordCardId('colors', 'Red'));

function apply(state: GameState, action: GameAction): ReturnType<typeof gameReducer> {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    throw new Error(`Action rejected: ${validation.rejection.code}`);
  }
  return gameReducer(state, validation.action);
}

describe('gameReducer', () => {
  describe('drawing', () => {
    it('draws the top draw-pile card face-up into the waste', () => {
      const { state } = createFixture(REDUCER_SPEC);
      const { state: next, outcome } = apply(state, { type: 'DRAW_CARD' });

      expect(next.drawPile).toEqual([rose]);
      expect(next.wastePile).toEqual([cat]);
      expect(next.cards[cat].faceUp).toBe(true);
      expect(next.movesRemaining).toBe(9);
      expect(next.status).toBe(GAME_STATUS.PLAYING);
      expect(outcome).toEqual({ kind: 'APPLIED' });
    });

    it('sets out of moves when the draw uses the last move', () => {
      const { state } = createFixture(REDUCER_SPEC);
      const { state: next } = apply({ ...state, movesRemaining: 1 }, { type: 'DRAW_CARD' });

      expect(next.movesRemaining).toBe(0);
      expect(next.status).toBe(GAME_STATUS.OUT_OF_MOVES);
    });
  });

  describe('recycling', () => {
    it('reverses the waste into the draw pile face-down', () => {
      const { state } = createFixture(REDUCER_SPEC);
      const afterDraws = apply(apply(state, { type: 'DRAW_CARD' }).state, {
        type: 'DRAW_CARD',
      }).state;
      const { state: next, outcome } = apply(afterDraws, { type: 'RECYCLE_WASTE' });

      expect(afterDraws.drawPile).toEqual([]);
      expect(afterDraws.wastePile).toEqual([cat, rose]);
      expect(next.drawPile).toEqual([rose, cat]);
      expect(next.wastePile).toEqual([]);
      expect(next.cards[cat].faceUp).toBe(false);
      expect(next.cards[rose].faceUp).toBe(false);
      expect(next.movesRemaining).toBe(7);
      expect(outcome).toEqual({ kind: 'APPLIED' });
    });
  });

  describe('tableau movement', () => {
    it('moves a single card and flips the newly exposed card', () => {
      const { state } = createFixture(REDUCER_SPEC);
      const { state: next } = apply(state, {
        type: 'MOVE_TABLEAU_STACK',
        fromColumnIndex: 0,
        cardId: catFlowers,
        toColumnIndex: 3,
      });

      expect(next.tableau[0]).toEqual([tulip]);
      expect(next.tableau[3]).toEqual([catFlowers]);
      expect(next.cards[tulip].faceUp).toBe(true);
      expect(next.movesRemaining).toBe(9);
    });

    it('moves a multi-card stack in order', () => {
      const { state } = createFixture(STACK_SPEC);
      const { state: next } = apply(state, {
        type: 'MOVE_TABLEAU_STACK',
        fromColumnIndex: 0,
        cardId: tulip,
        toColumnIndex: 1,
      });

      expect(next.tableau[0]).toEqual([]);
      expect(next.tableau[1]).toEqual([tulip, rose]);
      expect(next.movesRemaining).toBe(9);
    });

    it('moves the whole same-category run when its top card is picked', () => {
      const { state } = createFixture(STACK_SPEC);
      const { state: next } = apply(state, {
        type: 'MOVE_TABLEAU_STACK',
        fromColumnIndex: 0,
        cardId: rose,
        toColumnIndex: 1,
      });

      expect(next.tableau[0]).toEqual([]);
      expect(next.tableau[1]).toEqual([tulip, rose]);
    });

    it('flips an exposed card when a column is emptied of its top card', () => {
      const { state } = createFixture(STACK_SPEC);
      const { state: next } = apply(state, {
        type: 'MOVE_TABLEAU_STACK',
        fromColumnIndex: 3,
        cardId: dog,
        toColumnIndex: 1,
      });

      expect(next.tableau[3]).toEqual([catPets]);
      expect(next.cards[catPets].faceUp).toBe(true);
    });
  });

  describe('waste movement', () => {
    it('moves the top waste card to the tableau', () => {
      const { state } = createFixture(REDUCER_SPEC);
      const drawn = apply(state, { type: 'DRAW_CARD' }).state;
      const { state: next } = apply(drawn, {
        type: 'MOVE_WASTE_TO_TABLEAU',
        toColumnIndex: 3,
      });

      expect(next.wastePile).toEqual([]);
      expect(next.tableau[3]).toEqual([cat]);
      expect(next.movesRemaining).toBe(8);
    });
  });

  describe('category activation', () => {
    it('activates a category from the tableau and flips the exposed card', () => {
      const { state } = createFixture(REDUCER_SPEC);
      const { state: next, outcome } = apply(state, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catFlowers,
        slotIndex: 0,
      });

      expect(next.foundation[0]).toEqual({ categoryCardId: catFlowers, assignedWordIds: [] });
      expect(next.tableau[0]).toEqual([tulip]);
      expect(next.cards[tulip].faceUp).toBe(true);
      expect(next.movesRemaining).toBe(9);
      expect(outcome).toEqual({ kind: 'APPLIED' });
    });

    it('activates a category from the waste pile', () => {
      const { state } = createFixture(WASTE_CATEGORY_SPEC);
      const drawn = apply(state, { type: 'DRAW_CARD' }).state;
      const { state: next } = apply(drawn, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catColors,
        slotIndex: 1,
      });

      expect(next.wastePile).toEqual([]);
      expect(next.foundation[1]).toEqual({ categoryCardId: catColors, assignedWordIds: [] });
      expect(next.movesRemaining).toBe(8);
    });
  });

  describe('word assignment', () => {
    it('assigns a correct word from the tableau', () => {
      const { state } = createFixture(REDUCER_SPEC);
      const activated = apply(state, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catFlowers,
        slotIndex: 0,
      }).state;
      const { state: next, outcome } = apply(activated, {
        type: 'ASSIGN_WORD',
        cardId: tulip,
        slotIndex: 0,
      });

      expect(next.foundation[0]).toEqual({
        categoryCardId: catFlowers,
        assignedWordIds: [tulip],
      });
      expect(next.tableau[0]).toEqual([]);
      expect(next.movesRemaining).toBe(8);
      expect(outcome).toEqual({ kind: 'APPLIED' });
    });

    it('assigns a correct word from the waste pile', () => {
      const { state } = createFixture(REDUCER_SPEC);
      const activated = apply(state, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catPets,
        slotIndex: 0,
      }).state;
      const drawn = apply(activated, { type: 'DRAW_CARD' }).state;
      const { state: next } = apply(drawn, { type: 'ASSIGN_WORD', cardId: cat, slotIndex: 0 });

      expect(next.wastePile).toEqual([]);
      expect(next.foundation[0]).toEqual({ categoryCardId: catPets, assignedWordIds: [cat] });
    });

    it('flips an exposed card when a word leaves a tableau column', () => {
      const { state } = createFixture(FLIP_SPEC);
      const activated = apply(state, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catFlowers,
        slotIndex: 0,
      }).state;
      const { state: next } = apply(activated, {
        type: 'ASSIGN_WORD',
        cardId: tulip,
        slotIndex: 0,
      });

      expect(next.tableau[0]).toEqual([rose]);
      expect(next.cards[rose].faceUp).toBe(true);
    });

    it('treats an incorrect association as a valid attempt that leaves the card in place', () => {
      const { state } = createFixture(REDUCER_SPEC);
      const flowersActive = apply(state, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catFlowers,
        slotIndex: 0,
      }).state;
      const colorsActive = apply(flowersActive, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catColors,
        slotIndex: 1,
      }).state;
      const before = colorsActive;
      const { state: next, outcome } = apply(before, {
        type: 'ASSIGN_WORD',
        cardId: red,
        slotIndex: 0,
      });

      expect(next.tableau[2]).toEqual([red]);
      expect(next.foundation[0]).toEqual({ categoryCardId: catFlowers, assignedWordIds: [] });
      expect(next.movesRemaining).toBe(before.movesRemaining - 1);
      expect(outcome).toEqual({
        kind: 'INCORRECT_ASSOCIATION',
        cardId: red,
        wordCategoryId: categoryId('colors'),
        slotCategoryId: categoryId('flowers'),
      });
    });

    it('sets out of moves after an incorrect association on the last move', () => {
      const { state } = createFixture(REDUCER_SPEC);
      const flowersActive = apply(state, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catFlowers,
        slotIndex: 0,
      }).state;
      const colorsActive = apply(flowersActive, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catColors,
        slotIndex: 1,
      }).state;
      const { state: next } = apply(
        { ...colorsActive, movesRemaining: 1 },
        { type: 'ASSIGN_WORD', cardId: red, slotIndex: 0 },
      );

      expect(next.movesRemaining).toBe(0);
      expect(next.status).toBe(GAME_STATUS.OUT_OF_MOVES);
    });
  });

  describe('word stack assignment', () => {
    /** Column 0 holds a flowers word stack (Tulip, then Rose on top) over a face-down pets card. */
    const WORD_STACK_SPEC: LevelSpec = {
      id: 'level-reducer-word-stack',
      moves: 10,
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
    };

    it('assigns a same-category word stack as one move, bottom to top, and flips the exposed card', () => {
      const { state } = createFixture(WORD_STACK_SPEC);
      const active = apply(state, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catFlowers,
        slotIndex: 0,
      }).state;

      const next = apply(active, { type: 'ASSIGN_WORD', cardId: tulip, slotIndex: 0 }).state;

      expect(next.tableau[0]).toEqual([cat]);
      expect(next.cards[cat].faceUp).toBe(true);
      expect(next.foundation[0]).toEqual({
        categoryCardId: catFlowers,
        assignedWordIds: [tulip, rose],
      });
      expect(next.movesRemaining).toBe(active.movesRemaining - 1);
      expect(next.completedCategoryIds).toEqual([]);
    });

    it('treats a word stack of another category as one incorrect guess that leaves the stack in place', () => {
      const { state } = createFixture({
        id: 'level-reducer-wrong-word-stack',
        moves: 10,
        foundationSlots: 1,
        categories: [
          { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
          { id: 'colors', name: 'Colors', words: ['Red', 'Blue'] },
        ],
        tableau: [
          [categoryCardId('flowers')],
          [categoryCardId('colors'), wordCardId('colors', 'Blue'), wordCardId('colors', 'Red')],
        ],
        drawPile: [wordCardId('flowers', 'Tulip'), wordCardId('flowers', 'Rose')],
        faceUp: {
          [categoryCardId('flowers')]: true,
          [wordCardId('colors', 'Blue')]: true,
          [wordCardId('colors', 'Red')]: true,
        },
      });
      const active = apply(state, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catFlowers,
        slotIndex: 0,
      }).state;
      const blue = cardId(wordCardId('colors', 'Blue'));

      const result = apply(active, { type: 'ASSIGN_WORD', cardId: blue, slotIndex: 0 });

      expect(result.outcome).toEqual({
        kind: 'INCORRECT_ASSOCIATION',
        cardId: blue,
        wordCategoryId: categoryId('colors'),
        slotCategoryId: categoryId('flowers'),
      });
      expect(result.state.tableau[1]).toEqual([catColors, blue, red]);
      expect(result.state.foundation[0].assignedWordIds).toEqual([]);
      expect(result.state.movesRemaining).toBe(active.movesRemaining - 1);
    });
  });

  describe('word stack assignment from its top card', () => {
    /** Column 0 holds a flowers word stack (Tulip, then Rose on top) over a face-down pets card. */
    const TOP_STACK_SPEC: LevelSpec = {
      id: 'level-reducer-top-word-stack',
      moves: 10,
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
    };

    it('assigns the whole run when its top card is picked', () => {
      const { state } = createFixture(TOP_STACK_SPEC);
      const active = apply(state, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catFlowers,
        slotIndex: 0,
      }).state;

      const next = apply(active, { type: 'ASSIGN_WORD', cardId: rose, slotIndex: 0 }).state;

      expect(next.tableau[0]).toEqual([cat]);
      expect(next.foundation[0]).toEqual({
        categoryCardId: catFlowers,
        assignedWordIds: [tulip, rose],
      });
      expect(next.movesRemaining).toBe(active.movesRemaining - 1);
    });
  });

  describe('category completion', () => {
    it('removes the category cards and words, frees the slot, and costs no extra move', () => {
      const { level, state } = createFixture(REDUCER_SPEC);
      const flowersActive = apply(state, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catFlowers,
        slotIndex: 0,
      }).state;
      const firstWord = apply(flowersActive, {
        type: 'ASSIGN_WORD',
        cardId: tulip,
        slotIndex: 0,
      }).state;
      const firstDraw = apply(firstWord, { type: 'DRAW_CARD' }).state;
      const secondDraw = apply(firstDraw, { type: 'DRAW_CARD' }).state;
      const before = secondDraw;
      const { state: next, outcome } = apply(before, {
        type: 'ASSIGN_WORD',
        cardId: rose,
        slotIndex: 0,
      });

      expect(next.completedCategoryIds).toEqual([categoryId('flowers')]);
      expect(next.removedCardIds).toEqual(expect.arrayContaining([catFlowers, tulip, rose]));
      expect(next.foundation[0]).toEqual({ categoryCardId: null, assignedWordIds: [] });
      expect(next.movesRemaining).toBe(before.movesRemaining - 1);
      expect(next.status).toBe(GAME_STATUS.PLAYING);
      expect(outcome).toEqual({
        kind: 'CATEGORY_COMPLETED',
        categoryId: categoryId('flowers'),
        levelCompleted: false,
      });
      expect(validateGameState(next, level).ok).toBe(true);
    });

    it('reuses a freed foundation slot', () => {
      const { state } = createFixture(REDUCER_SPEC);
      const flowersActive = apply(state, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catFlowers,
        slotIndex: 0,
      }).state;
      const firstWord = apply(flowersActive, {
        type: 'ASSIGN_WORD',
        cardId: tulip,
        slotIndex: 0,
      }).state;
      const firstDraw = apply(firstWord, { type: 'DRAW_CARD' }).state;
      const secondDraw = apply(firstDraw, { type: 'DRAW_CARD' }).state;
      const completed = apply(secondDraw, {
        type: 'ASSIGN_WORD',
        cardId: rose,
        slotIndex: 0,
      }).state;
      const petsActive = apply(completed, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catPets,
        slotIndex: 0,
      }).state;

      expect(petsActive.foundation[0]).toEqual({ categoryCardId: catPets, assignedWordIds: [] });
    });

    it('completes a full category stack in the activation move, even on the last move', () => {
      const { level, state } = createFixture(FULL_STACK_SPEC);
      let current = apply(state, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catPets,
        slotIndex: 1,
      }).state;
      current = apply(current, { type: 'DRAW_CARD' }).state;
      current = apply(current, { type: 'ASSIGN_WORD', cardId: dog, slotIndex: 1 }).state;
      const lastMove = { ...current, movesRemaining: 1 };
      const { state: next, outcome } = apply(lastMove, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catFlowers,
        slotIndex: 0,
      });

      expect(next.completedCategoryIds).toEqual([categoryId('pets'), categoryId('flowers')]);
      expect(next.removedCardIds).toEqual(expect.arrayContaining([catFlowers, tulip, rose]));
      expect(next.tableau[0]).toEqual([]);
      expect(next.foundation[0]).toEqual({ categoryCardId: null, assignedWordIds: [] });
      expect(next.movesRemaining).toBe(0);
      expect(next.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
      expect(outcome).toEqual({
        kind: 'CATEGORY_COMPLETED',
        categoryId: categoryId('flowers'),
        levelCompleted: true,
      });
      expect(validateGameState(next, level).ok).toBe(true);
    });
  });

  describe('level completion', () => {
    function playToLevelComplete(): GameState {
      const { state } = createFixture(TWO_CATEGORY_SPEC);
      let current = apply(state, {
        type: 'ACTIVATE_CATEGORY',
        cardId: catFlowers,
        slotIndex: 0,
      }).state;
      current = apply(current, { type: 'ASSIGN_WORD', cardId: tulip, slotIndex: 0 }).state;
      current = apply(current, { type: 'DRAW_CARD' }).state;
      current = apply(current, { type: 'DRAW_CARD' }).state;
      current = apply(current, { type: 'ASSIGN_WORD', cardId: rose, slotIndex: 0 }).state;
      current = apply(current, { type: 'ACTIVATE_CATEGORY', cardId: catPets, slotIndex: 0 }).state;
      current = apply(current, { type: 'ASSIGN_WORD', cardId: dog, slotIndex: 0 }).state;
      return current;
    }

    it('completes the level when the last category completes', () => {
      const { level } = createFixture(TWO_CATEGORY_SPEC);
      const before = playToLevelComplete();
      const { state: next, outcome } = apply(before, {
        type: 'ASSIGN_WORD',
        cardId: cat,
        slotIndex: 0,
      });

      expect(next.completedCategoryIds).toEqual([categoryId('flowers'), categoryId('pets')]);
      expect(next.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
      expect(outcome).toEqual({
        kind: 'CATEGORY_COMPLETED',
        categoryId: categoryId('pets'),
        levelCompleted: true,
      });
      expect(validateGameState(next, level).ok).toBe(true);
    });

    it('lets a winning move use the last move', () => {
      const before = playToLevelComplete();
      const lastMove = { ...before, movesRemaining: 1 };
      const { state: next } = apply(lastMove, { type: 'ASSIGN_WORD', cardId: cat, slotIndex: 0 });

      expect(next.movesRemaining).toBe(0);
      expect(next.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
    });
  });

  describe('granting moves', () => {
    it('returns an out-of-moves game to playing', () => {
      const { state } = createFixture(REDUCER_SPEC);
      const outOfMoves = { ...state, status: GAME_STATUS.OUT_OF_MOVES, movesRemaining: 0 };
      const { state: next, outcome } = apply(outOfMoves, { type: 'GRANT_MOVES', amount: 5 });

      expect(next.movesRemaining).toBe(5);
      expect(next.status).toBe(GAME_STATUS.PLAYING);
      expect(outcome).toEqual({ kind: 'MOVES_GRANTED', amount: 5 });
    });

    it('adds moves while playing', () => {
      const { state } = createFixture(REDUCER_SPEC);
      const { state: next } = apply(state, { type: 'GRANT_MOVES', amount: 3 });

      expect(next.movesRemaining).toBe(13);
      expect(next.status).toBe(GAME_STATUS.PLAYING);
    });
  });

  it('keeps every state valid through a full game', () => {
    const { level, state } = createFixture(TWO_CATEGORY_SPEC);
    let current = state;
    const actions: GameAction[] = [
      { type: 'ACTIVATE_CATEGORY', cardId: catFlowers, slotIndex: 0 },
      { type: 'ASSIGN_WORD', cardId: tulip, slotIndex: 0 },
      { type: 'DRAW_CARD' },
      { type: 'DRAW_CARD' },
      { type: 'ASSIGN_WORD', cardId: rose, slotIndex: 0 },
      { type: 'ACTIVATE_CATEGORY', cardId: catPets, slotIndex: 0 },
      { type: 'ASSIGN_WORD', cardId: dog, slotIndex: 0 },
      { type: 'ASSIGN_WORD', cardId: cat, slotIndex: 0 },
    ];

    for (const action of actions) {
      current = apply(current, action).state;
      expect(validateGameState(current, level).ok).toBe(true);
    }

    expect(current.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
  });

  it('does not mutate a frozen input state', () => {
    const { state } = createFixture(REDUCER_SPEC);
    const frozen = Object.freeze({
      ...state,
      cards: Object.freeze({ ...state.cards }),
      tableau: Object.freeze(state.tableau.map((column) => Object.freeze([...column]))),
      drawPile: Object.freeze([...state.drawPile]),
      wastePile: Object.freeze([...state.wastePile]),
      foundation: Object.freeze(
        state.foundation.map((slot) =>
          Object.freeze({ ...slot, assignedWordIds: Object.freeze([...slot.assignedWordIds]) }),
        ),
      ),
    });
    const snapshot = JSON.parse(JSON.stringify(state)) as GameState;

    expect(() => apply(frozen as GameState, { type: 'DRAW_CARD' })).not.toThrow();
    expect(state).toEqual(snapshot);
  });

  it('flips a face-down exposed card only when needed', () => {
    const { state } = createFixture(REDUCER_SPEC);
    const activated = apply(state, {
      type: 'ACTIVATE_CATEGORY',
      cardId: catFlowers,
      slotIndex: 0,
    }).state;
    const alreadyUp = setCardFaceUp(activated, tulip, true);
    const { state: next } = apply(alreadyUp, {
      type: 'MOVE_TABLEAU_STACK',
      fromColumnIndex: 0,
      cardId: tulip,
      toColumnIndex: 3,
    });

    expect(next.cards[tulip].faceUp).toBe(true);
    expect(next.tableau[0]).toEqual([]);
  });
});

describe('Send back (docs/game-rules.md §8.6)', () => {
  const sendBack: GameAction = { type: 'SEND_BACK_CATEGORY', slotIndex: 0 };

  function apply(state: GameState, action: GameAction) {
    const validated = validateGameAction(state, action);
    if (!validated.ok) {
      throw new Error(validated.rejection.code);
    }
    return gameReducer(state, validated.action);
  }

  it('sends the card face-down to the bottom of the draw pile and keeps its words', () => {
    const { level, state } = createStuckFixture();

    const { state: next, outcome } = apply(deepFreeze(state), sendBack);

    expect(outcome).toEqual({ kind: 'APPLIED' });
    expect(next.foundation).toEqual([{ categoryCardId: null, assignedWordIds: [] }]);
    expect(next.drawPile).toEqual([cardId(COLORS), ...state.drawPile]);
    expect(next.cards[cardId(COLORS)].faceUp).toBe(false);
    expect(next.savedWordIds).toEqual({ [COLORS]: [BLUE] });
    expect(next.cards[cardId(BLUE)].faceUp).toBe(true);
    expect(next.movesRemaining).toBe(state.movesRemaining - 1);
    expect(validateGameState(next, level).ok).toBe(true);
  });

  it('runs out of moves when it takes the last one', () => {
    const { state } = createStuckFixture();

    const { state: next } = apply({ ...state, movesRemaining: 1 }, sendBack);

    expect(next.status).toBe(GAME_STATUS.OUT_OF_MOVES);
  });

  it('keeps no saved words for a slot without words', () => {
    const { state } = createStuckFixture();
    const bare: GameState = {
      ...state,
      tableau: state.tableau.map((column) => column.slice(-1)),
      drawPile: [],
      foundation: [{ categoryCardId: cardId(COLORS), assignedWordIds: [] }],
    };

    const { state: next } = apply(bare, sendBack);

    expect(next.savedWordIds).toEqual({});
  });

  it('completes the category when the saved words and the stack fill the slot', () => {
    const flowers = cardId(categoryCardId('flowers'));
    const tulip = cardId(wordCardId('flowers', 'Tulip'));
    const rose = cardId(wordCardId('flowers', 'Rose'));
    const { level, state } = createEngineFixture();

    // Tulip turns face-up, so it is a category stack with the Flowers card.
    const stacked = withSavedWords(setCardFaceUp(state, tulip, true), flowers, [rose]);

    const { state: next, outcome } = apply(stacked, {
      type: 'ACTIVATE_CATEGORY',
      cardId: flowers,
      slotIndex: 0,
    });

    expect(outcome).toMatchObject({ kind: 'CATEGORY_COMPLETED' });
    expect(next.removedCardIds).toEqual(expect.arrayContaining([flowers, rose, tulip]));
    expect(next.savedWordIds).toEqual({});
    expect(validateGameState(next, level).ok).toBe(true);
  });

  it('puts the saved words in the slot first, then the stack words', () => {
    const flowers = cardId(categoryCardId('flowers'));
    const tulip = cardId(wordCardId('flowers', 'Tulip'));
    const rose = cardId(wordCardId('flowers', 'Rose'));
    const daisy = cardId(wordCardId('flowers', 'Daisy'));
    const fixture = createFixture({
      categories: [{ id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose', 'Daisy'] }],
      tableau: [[wordCardId('flowers', 'Tulip'), categoryCardId('flowers')]],
      drawPile: [wordCardId('flowers', 'Rose'), wordCardId('flowers', 'Daisy')],
      faceUp: { [wordCardId('flowers', 'Tulip')]: true },
    });

    const next = play(withSavedWords(fixture.state, flowers, [rose]), {
      type: 'ACTIVATE_CATEGORY',
      cardId: flowers,
      slotIndex: 0,
    });

    expect(next.foundation[0]).toEqual({
      categoryCardId: flowers,
      assignedWordIds: [rose, tulip],
    });
    expect(next.drawPile).toEqual([daisy]);
    expect(next.savedWordIds).toEqual({});
    expect(validateGameState(next, fixture.level).ok).toBe(true);
  });
});
