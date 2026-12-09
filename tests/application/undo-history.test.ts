import type { GameAction, GameActionOutcome } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { MAX_UNDO_DEPTH, isUndoable, popUndo, pushUndo } from '@/application/undo-history';
import { cardId, categoryId, createEngineFixture } from '@tests/support/fixtures/engine';

function states(count: number): GameState[] {
  const { state } = createEngineFixture();
  return Array.from({ length: count }, (_, index) => ({ ...state, movesRemaining: index }));
}

describe('undo history', () => {
  it('holds at most 50 snapshots', () => {
    expect(MAX_UNDO_DEPTH).toBe(50);
  });

  it('pushes a snapshot on top without mutating the history', () => {
    const [first, second] = states(2);
    const history = pushUndo([], first);
    const next = pushUndo(history, second);

    expect(history).toEqual([first]);
    expect(next).toEqual([first, second]);
  });

  it('drops the oldest snapshot past the depth cap', () => {
    const all = states(MAX_UNDO_DEPTH + 1);
    const history = all.reduce<readonly GameState[]>((acc, state) => pushUndo(acc, state), []);

    expect(history).toHaveLength(MAX_UNDO_DEPTH);
    expect(history[0]).toBe(all[1]);
    expect(history[MAX_UNDO_DEPTH - 1]).toBe(all[MAX_UNDO_DEPTH]);
  });

  it('pops nothing from an empty history', () => {
    expect(popUndo([])).toBeNull();
  });

  it('pops the newest snapshot and returns the rest', () => {
    const [first, second] = states(2);
    const history = [first, second];

    expect(popUndo(history)).toEqual({ previous: second, history: [first] });
    expect(history).toEqual([first, second]);
  });
});

describe('isUndoable', () => {
  const applied: GameActionOutcome = { kind: 'APPLIED' };
  const assign: GameAction = { type: 'ASSIGN_WORD', cardId: cardId('word'), slotIndex: 0 };

  it.each<GameAction>([
    { type: 'DRAW_CARD' },
    { type: 'RECYCLE_WASTE' },
    { type: 'MOVE_TABLEAU_STACK', fromColumnIndex: 0, cardId: cardId('word'), toColumnIndex: 1 },
    { type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex: 0 },
    { type: 'ACTIVATE_CATEGORY', cardId: cardId('category'), slotIndex: 0 },
    assign,
  ])('takes back a card movement: $type', (action) => {
    expect(isUndoable(action, applied)).toBe(true);
  });

  it('takes back a completing assignment', () => {
    expect(
      isUndoable(assign, {
        kind: 'CATEGORY_COMPLETED',
        categoryId: categoryId('fruit'),
        levelCompleted: false,
      }),
    ).toBe(true);
  });

  it('skips an incorrect association', () => {
    expect(
      isUndoable(assign, {
        kind: 'INCORRECT_ASSOCIATION',
        cardId: cardId('word'),
        wordCategoryId: categoryId('fruit'),
        slotCategoryId: categoryId('tools'),
      }),
    ).toBe(false);
  });

  it('skips granted moves', () => {
    expect(
      isUndoable({ type: 'GRANT_MOVES', amount: 5 }, { kind: 'MOVES_GRANTED', amount: 5 }),
    ).toBe(false);
  });
});
