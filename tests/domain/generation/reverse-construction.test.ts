import type { Card } from '@/domain/entities/card';
import type { Category } from '@/domain/entities/category';
import {
  applyInverseStep,
  createSolvedState,
  type InverseStep,
} from '@/domain/generation/reverse-construction';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { resolveGameStatus } from '@/domain/rules/completion';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import { unsafeCardId, type CardId } from '@/domain/value-objects/card-id';
import { unsafeCategoryId } from '@/domain/value-objects/category-id';
import { GAME_STATUS } from '@/domain/value-objects/game-status';

/**
 * Three categories of four words. Cards are named by short codes: `F` is the fruits category
 * card and `f1`–`f4` its words; likewise `T`/`t` for tools and `B`/`b` for birds.
 */
const CATEGORY_IDS = { F: 'fruits', T: 'tools', B: 'birds' } as const;
type CategoryCode = keyof typeof CATEGORY_IDS;
const CODES = Object.keys(CATEGORY_IDS) as CategoryCode[];

const CATEGORIES: readonly Category[] = CODES.map((code) => ({
  id: unsafeCategoryId(CATEGORY_IDS[code]),
  name: CATEGORY_IDS[code],
  requiredCount: 4,
}));

/** `F` → `category-fruits`, `f2` → `word-fruits-2`. A leading `_` marks a face-down card. */
function id(code: string): CardId {
  const plain = code.replace(/^_/, '');
  const categoryCode = plain[0].toUpperCase() as CategoryCode;
  const categoryId = CATEGORY_IDS[categoryCode];

  return unsafeCardId(
    plain.length === 1 ? `category-${categoryId}` : `word-${categoryId}-${plain.slice(1)}`,
  );
}

function categoryCodes(code: CategoryCode): string[] {
  const word = code.toLowerCase();
  return [code, `${word}1`, `${word}2`, `${word}3`, `${word}4`];
}

function allCards(): Card[] {
  return CODES.flatMap((code) =>
    categoryCodes(code).map((cardCode): Card => {
      const categoryId = unsafeCategoryId(CATEGORY_IDS[code]);
      return cardCode.length === 1
        ? { id: id(cardCode), type: 'category', categoryId, name: categoryId, faceUp: true }
        : { id: id(cardCode), type: 'word', categoryId, text: cardCode, faceUp: true };
    }),
  );
}

type Layout = {
  readonly tableau?: readonly (readonly string[])[];
  readonly waste?: readonly string[];
  readonly draw?: readonly string[];
  readonly foundation?: readonly { readonly category: string | null; readonly words: string[] }[];
  /** Completed categories, in completion order. Their cards are removed. */
  readonly completed?: readonly CategoryCode[];
  readonly movesRemaining?: number;
};

/** A board state for the inverse steps. Cards not mentioned are left out of every location. */
function board(layout: Layout): GameState {
  const cards: Record<string, Card> = {};
  for (const card of allCards()) {
    cards[card.id] = card;
  }
  const faceDown = (code: string) => {
    cards[id(code)] = { ...cards[id(code)], faceUp: false };
  };

  const tableau = (layout.tableau ?? [[], [], []]).map((column) =>
    column.map((code) => {
      if (code.startsWith('_')) faceDown(code);
      return id(code);
    }),
  );
  const drawPile = (layout.draw ?? []).map((code) => {
    faceDown(code);
    return id(code);
  });
  const completed = layout.completed ?? [];

  const state: GameState = {
    levelId: 'gen-test',
    status: GAME_STATUS.PLAYING,
    categories: CATEGORIES,
    cards,
    tableau,
    drawPile,
    wastePile: (layout.waste ?? []).map(id),
    foundation: (
      layout.foundation ?? [
        { category: null, words: [] },
        { category: null, words: [] },
        { category: null, words: [] },
      ]
    ).map((slot) => ({
      categoryCardId: slot.category === null ? null : id(slot.category),
      assignedWordIds: slot.words.map(id),
    })),
    completedCategoryIds: completed.map((code) => unsafeCategoryId(CATEGORY_IDS[code])),
    removedCardIds: completed.flatMap((code) => categoryCodes(code).map(id)),
    movesRemaining: layout.movesRemaining ?? 10,
    locks: [],
    collectedKeyIds: [],
    savedWordIds: {},
  };

  return { ...state, status: resolveGameStatus(state) };
}

/** Applies the inverse step, then its forward action through the engine. */
function roundTrip(
  state: GameState,
  step: InverseStep,
): { before: GameState; action: GameAction; after: GameState } {
  const inverse = applyInverseStep(state, step);
  if (!inverse.ok) {
    throw new Error(`Inverse step rejected: ${inverse.reason}`);
  }

  const validated = validateGameAction(inverse.state, inverse.action);
  if (!validated.ok) {
    throw new Error(`Forward action rejected: ${validated.rejection.code}`);
  }

  return {
    before: inverse.state,
    action: inverse.action,
    after: gameReducer(inverse.state, validated.action).state,
  };
}

function rejection(state: GameState, step: InverseStep): string | null {
  const result = applyInverseStep(state, step);
  return result.ok ? null : result.reason;
}

const toColumn = (columnIndex: number, turnFaceDown = false) =>
  ({ kind: 'column', columnIndex, turnFaceDown }) as const;
const toWaste = { kind: 'waste' } as const;

describe('createSolvedState', () => {
  it('builds the end state: every category complete and every card removed, face-up', () => {
    const cards = allCards().map((card) => ({ ...card, faceUp: false }));
    const state = createSolvedState({
      levelId: 'gen-test',
      categories: CATEGORIES,
      cards,
      columns: 4,
      foundationSlots: 3,
    });

    expect(state).toEqual(
      board({
        tableau: [[], [], [], []],
        completed: ['F', 'T', 'B'],
        movesRemaining: 0,
      }),
    );
    expect(state.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
  });
});

describe('applyInverseStep', () => {
  it('adds the move the forward action spends', () => {
    const solved = board({ completed: ['F', 'T', 'B'], movesRemaining: 0 });
    const result = applyInverseStep(solved, { type: 'UNCOMPLETE', slotIndex: 0, target: toWaste });

    expect(result.ok && result.state.movesRemaining).toBe(1);
    expect(result.ok && result.state.status).toBe(GAME_STATUS.PLAYING);
  });

  describe('UNCOMPLETE', () => {
    it('undoes the ASSIGN_WORD that completed the last completed category', () => {
      const state = board({ tableau: [['f1'], [], []], completed: ['T', 'B'] });
      const { before, action, after } = roundTrip(state, {
        type: 'UNCOMPLETE',
        slotIndex: 1,
        target: toColumn(0),
      });

      expect(action).toEqual({ type: 'ASSIGN_WORD', cardId: id('b4'), slotIndex: 1 });
      expect(before.foundation[1]).toEqual({
        categoryCardId: id('B'),
        assignedWordIds: [id('b1'), id('b2'), id('b3')],
      });
      expect(before.tableau[0]).toEqual([id('f1'), id('b4')]);
      expect(after).toEqual(state);
    });

    it('can put the completing word on the waste', () => {
      const state = board({ waste: ['f1'], completed: ['B'] });
      const { before, after } = roundTrip(state, {
        type: 'UNCOMPLETE',
        slotIndex: 2,
        target: toWaste,
      });

      expect(before.wastePile).toEqual([id('f1'), id('b4')]);
      expect(after).toEqual(state);
    });

    it('rejects an occupied slot', () => {
      const state = board({
        foundation: [{ category: 'F', words: [] }],
        completed: ['B'],
      });

      expect(rejection(state, { type: 'UNCOMPLETE', slotIndex: 0, target: toWaste })).toBe(
        'SLOT_NOT_FREE',
      );
    });

    it('rejects a missing slot', () => {
      const state = board({ completed: ['B'] });

      expect(rejection(state, { type: 'UNCOMPLETE', slotIndex: 3, target: toWaste })).toBe(
        'SLOT_NOT_FOUND',
      );
    });

    it('rejects a state with no completed category', () => {
      expect(rejection(board({}), { type: 'UNCOMPLETE', slotIndex: 0, target: toWaste })).toBe(
        'NOTHING_COMPLETED',
      );
    });
  });

  describe('card targets', () => {
    const slotWithWords = { category: 'F', words: ['f1', 'f2'] };

    it('turns the old top face-down when every card below it is face-down', () => {
      const state = board({
        tableau: [['_t1', 't2'], [], []],
        foundation: [slotWithWords],
      });
      const { before, after } = roundTrip(state, {
        type: 'UNASSIGN',
        slotIndex: 0,
        target: toColumn(0, true),
      });

      expect(before.tableau[0]).toEqual([id('t1'), id('t2'), id('f2')]);
      expect(before.cards[id('t2')].faceUp).toBe(false);
      expect(after).toEqual(state);
    });

    it('cannot turn the old top face-down above a face-up card', () => {
      const state = board({ tableau: [['t1', 't2'], [], []], foundation: [slotWithWords] });

      expect(rejection(state, { type: 'UNASSIGN', slotIndex: 0, target: toColumn(0, true) })).toBe(
        'CANNOT_TURN_FACE_DOWN',
      );
    });

    it('cannot turn the top of an empty column face-down', () => {
      const state = board({ foundation: [slotWithWords] });

      expect(rejection(state, { type: 'UNASSIGN', slotIndex: 0, target: toColumn(1, true) })).toBe(
        'CANNOT_TURN_FACE_DOWN',
      );
    });

    it('rejects a missing column', () => {
      const state = board({ foundation: [slotWithWords] });

      expect(rejection(state, { type: 'UNASSIGN', slotIndex: 0, target: toColumn(3) })).toBe(
        'COLUMN_NOT_FOUND',
      );
    });
  });

  describe('UNASSIGN', () => {
    it('undoes ASSIGN_WORD of the slot’s last word', () => {
      const state = board({
        tableau: [['t1'], [], []],
        foundation: [
          { category: null, words: [] },
          { category: 'F', words: ['f1', 'f2', 'f3'] },
        ],
      });
      const { action, after } = roundTrip(state, {
        type: 'UNASSIGN',
        slotIndex: 1,
        target: toColumn(0),
      });

      expect(action).toEqual({ type: 'ASSIGN_WORD', cardId: id('f3'), slotIndex: 1 });
      expect(after).toEqual(state);
    });

    it('rejects a slot with no words', () => {
      const state = board({ foundation: [{ category: 'F', words: [] }] });

      expect(rejection(state, { type: 'UNASSIGN', slotIndex: 0, target: toWaste })).toBe(
        'SLOT_HAS_NO_WORDS',
      );
    });

    it('rejects a missing slot', () => {
      expect(rejection(board({}), { type: 'UNASSIGN', slotIndex: 5, target: toWaste })).toBe(
        'SLOT_NOT_FOUND',
      );
    });
  });

  describe('UNACTIVATE', () => {
    it('undoes ACTIVATE_CATEGORY of a slot holding only its category card', () => {
      const state = board({ foundation: [{ category: 'T', words: [] }] });
      const { action, after } = roundTrip(state, {
        type: 'UNACTIVATE',
        slotIndex: 0,
        target: toWaste,
      });

      expect(action).toEqual({ type: 'ACTIVATE_CATEGORY', cardId: id('T'), slotIndex: 0 });
      expect(after).toEqual(state);
    });

    it('rejects a slot that still holds words', () => {
      const state = board({ foundation: [{ category: 'T', words: ['t1'] }] });

      expect(rejection(state, { type: 'UNACTIVATE', slotIndex: 0, target: toWaste })).toBe(
        'SLOT_HAS_WORDS',
      );
    });

    it('rejects an empty slot', () => {
      expect(rejection(board({}), { type: 'UNACTIVATE', slotIndex: 0, target: toWaste })).toBe(
        'SLOT_EMPTY',
      );
    });
  });

  describe('UNMOVE_STACK', () => {
    const unmove = (count: number, turnFaceDown = false): InverseStep => ({
      type: 'UNMOVE_STACK',
      fromColumnIndex: 0,
      count,
      toColumnIndex: 1,
      turnFaceDown,
    });

    it('undoes MOVE_TABLEAU_STACK of a run that sat on a card of its category', () => {
      const state = board({ tableau: [['f1', 'f2', 'f3'], ['_t1', 't2'], []] });
      const { before, action, after } = roundTrip(state, unmove(2, true));

      expect(action).toEqual({
        type: 'MOVE_TABLEAU_STACK',
        fromColumnIndex: 1,
        cardId: id('f2'),
        toColumnIndex: 0,
      });
      expect(before.tableau).toEqual([[id('f1')], [id('t1'), id('t2'), id('f2'), id('f3')], []]);
      expect(after).toEqual(state);
    });

    it('can take a whole column that is one run', () => {
      const state = board({ tableau: [['f1', 'f2'], ['t1'], []] });
      const { before, after } = roundTrip(state, unmove(2));

      expect(before.tableau[0]).toEqual([]);
      expect(after).toEqual(state);
    });

    it('rejects a run left on a card of another category', () => {
      const state = board({ tableau: [['t1', 'f1'], [], []] });

      expect(rejection(state, unmove(1))).toBe('EXPOSED_TOP_INVALID');
    });

    it('rejects a run left on a face-down card', () => {
      const state = board({ tableau: [['_f1', 'f2'], [], []] });

      expect(rejection(state, unmove(1))).toBe('EXPOSED_TOP_INVALID');
    });

    it('rejects a run of mixed categories', () => {
      const state = board({ tableau: [['t1', 'f1'], [], []] });

      expect(rejection(state, unmove(2))).toBe('RUN_INVALID');
    });

    it('rejects a run with a face-down card', () => {
      const state = board({ tableau: [['_f1', 'f2'], [], []] });

      expect(rejection(state, unmove(2))).toBe('RUN_INVALID');
    });

    it('rejects an empty or too long run', () => {
      const state = board({ tableau: [['f1'], [], []] });

      expect(rejection(state, unmove(0))).toBe('RUN_INVALID');
      expect(rejection(state, unmove(2))).toBe('RUN_INVALID');
    });

    it('rejects moving a run to its own column', () => {
      const state = board({ tableau: [['f1'], [], []] });

      expect(rejection(state, { ...unmove(1), toColumnIndex: 0 } as InverseStep)).toBe(
        'SAME_COLUMN',
      );
    });

    it('rejects missing columns', () => {
      const state = board({ tableau: [['f1'], [], []] });

      expect(rejection(state, { ...unmove(1), toColumnIndex: 4 } as InverseStep)).toBe(
        'COLUMN_NOT_FOUND',
      );
      expect(rejection(state, { ...unmove(1), fromColumnIndex: 4 } as InverseStep)).toBe(
        'COLUMN_NOT_FOUND',
      );
    });

    it('undoes MOVE_TABLEAU_STACK of a capped run onto a word of its category', () => {
      const state = board({ tableau: [['f1', 'f2', 'F'], [], []] });
      const { before, after } = roundTrip(state, unmove(2));

      expect(before.tableau).toEqual([[id('f1')], [id('f2'), id('F')], []]);
      expect(after).toEqual(state);
    });

    it('rejects a run left on its own category card (a cap)', () => {
      const state = board({ tableau: [['F', 'f1'], [], []] });

      expect(rejection(state, unmove(1))).toBe('EXPOSED_TOP_INVALID');
    });

    it('rejects a run with a category card below its top', () => {
      const state = board({ tableau: [['f1', 'F', 'f2'], [], []] });

      expect(rejection(state, unmove(2))).toBe('RUN_INVALID');
    });

    it('cannot turn the destination top face-down above a face-up card', () => {
      const state = board({ tableau: [['f1'], ['t1', 't2'], []] });

      expect(rejection(state, unmove(1, true))).toBe('CANNOT_TURN_FACE_DOWN');
    });
  });

  describe('UNMOVE_WASTE', () => {
    const unmove: InverseStep = { type: 'UNMOVE_WASTE', fromColumnIndex: 0 };

    it('undoes MOVE_WASTE_TO_TABLEAU onto a card of the same category', () => {
      const state = board({ tableau: [['f1', 'f2'], [], []], waste: ['t1'] });
      const { before, action, after } = roundTrip(state, unmove);

      expect(action).toEqual({ type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: 0 });
      expect(before.wastePile).toEqual([id('t1'), id('f2')]);
      expect(after).toEqual(state);
    });

    it('can empty a column', () => {
      const state = board({ tableau: [['f1'], [], []] });

      expect(roundTrip(state, unmove).after).toEqual(state);
    });

    it('rejects a card left on a card of another category or a face-down card', () => {
      expect(rejection(board({ tableau: [['t1', 'f1'], [], []] }), unmove)).toBe(
        'EXPOSED_TOP_INVALID',
      );
      expect(rejection(board({ tableau: [['_f1', 'f2'], [], []] }), unmove)).toBe(
        'EXPOSED_TOP_INVALID',
      );
    });

    it('rejects a card left on its own category card (a cap)', () => {
      expect(rejection(board({ tableau: [['F', 'f1'], [], []] }), unmove)).toBe(
        'EXPOSED_TOP_INVALID',
      );
    });

    it('rejects an empty or missing column', () => {
      expect(rejection(board({}), unmove)).toBe('COLUMN_EMPTY');
      expect(rejection(board({}), { type: 'UNMOVE_WASTE', fromColumnIndex: 3 })).toBe(
        'COLUMN_NOT_FOUND',
      );
    });
  });

  describe('UNDRAW', () => {
    it('undoes DRAW_CARD: the waste top goes face-down onto the draw pile', () => {
      const state = board({ draw: ['f1'], waste: ['t1', 'f2'] });
      const { before, action, after } = roundTrip(state, { type: 'UNDRAW' });

      expect(action).toEqual({ type: 'DRAW_CARD' });
      expect(before.drawPile).toEqual([id('f1'), id('f2')]);
      expect(before.cards[id('f2')].faceUp).toBe(false);
      expect(after).toEqual(state);
    });

    it('rejects an empty waste', () => {
      expect(rejection(board({ draw: ['f1'] }), { type: 'UNDRAW' })).toBe('WASTE_EMPTY');
    });
  });

  describe('UNRECYCLE', () => {
    it('undoes RECYCLE_WASTE: the draw pile turns over onto the waste', () => {
      const state = board({ draw: ['f1', 't1', 'f2'] });
      const { before, action, after } = roundTrip(state, { type: 'UNRECYCLE' });

      expect(action).toEqual({ type: 'RECYCLE_WASTE' });
      expect(before.drawPile).toEqual([]);
      expect(before.wastePile).toEqual([id('f2'), id('t1'), id('f1')]);
      expect(before.wastePile.every((cardId) => before.cards[cardId].faceUp)).toBe(true);
      expect(after).toEqual(state);
    });

    it('rejects a non-empty waste', () => {
      expect(rejection(board({ draw: ['f1'], waste: ['t1'] }), { type: 'UNRECYCLE' })).toBe(
        'WASTE_NOT_EMPTY',
      );
    });

    it('rejects an empty draw pile', () => {
      expect(rejection(board({}), { type: 'UNRECYCLE' })).toBe('DRAW_PILE_EMPTY');
    });
  });
});
