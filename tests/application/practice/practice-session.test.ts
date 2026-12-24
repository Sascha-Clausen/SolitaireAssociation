import { GameSessionNotLoadedError } from '@/application/errors';
import { createPracticeSession } from '@/application/practice/practice-session';
import type { Language } from '@/domain/generation/word-bank';

async function loaded(language: Language = 'en') {
  const session = createPracticeSession({ getLanguage: () => language });
  const result = await session.load('anything');
  return { session, result };
}

const cardId = (value: string) => value as never;

describe('createPracticeSession', () => {
  it('loads the practice table in the current language, whatever ID it is asked for', async () => {
    const { result } = await loaded('de');

    expect(result).toMatchObject({
      level: { id: 'practice', name: 'Übungstisch' },
      restored: false,
      generation: { seed: 0, difficulty: 'custom', generatorVersion: 0 },
    });
    expect(result.state.movesRemaining).toBe(99);
  });

  it('throws before it has loaded', () => {
    const session = createPracticeSession({ getLanguage: () => 'en' });

    expect(() => session.getState()).toThrow(GameSessionNotLoadedError);
    expect(() => session.getLevel()).toThrow(GameSessionNotLoadedError);
    expect(() => session.restart()).toThrow(GameSessionNotLoadedError);
  });

  it('costs no move for a move, a wrong association, a draw or a recycle', async () => {
    const { session, result } = await loaded();

    const move = session.dispatch({
      type: 'MOVE_TABLEAU_STACK',
      fromColumnIndex: 0,
      cardId: cardId('practice-a2'),
      toColumnIndex: 1,
    });
    expect(move.outcome).toEqual({ kind: 'APPLIED' });
    expect(move.state.movesRemaining).toBe(99);

    session.dispatch({ type: 'ACTIVATE_CATEGORY', cardId: cardId('practice-b'), slotIndex: 0 });
    const wrong = session.dispatch({
      type: 'ASSIGN_WORD',
      cardId: cardId('practice-a3'),
      slotIndex: 0,
    });
    expect(wrong.outcome).toMatchObject({ kind: 'INCORRECT_ASSOCIATION' });
    expect(wrong.state.movesRemaining).toBe(99);

    for (let index = 0; index < result.level.drawPile.length; index += 1) {
      expect(session.dispatch({ type: 'DRAW_CARD' }).state.movesRemaining).toBe(99);
    }
    const recycle = session.dispatch({ type: 'RECYCLE_WASTE' });
    expect(recycle.outcome).toEqual({ kind: 'APPLIED' });
    expect(recycle.state.movesRemaining).toBe(99);
    expect(session.getState()).toEqual(recycle.state);
  });

  it('changes nothing for a rejected action', async () => {
    const { session, result } = await loaded();

    const rejected = session.dispatch({ type: 'RECYCLE_WASTE' });

    expect(rejected.rejection).not.toBeNull();
    expect(rejected.state).toEqual(result.state);
  });

  it('redeals the table on restart', async () => {
    const { session, result } = await loaded();
    session.dispatch({ type: 'DRAW_CARD' });

    expect(session.restart().state).toEqual(result.state);
    expect(session.getState()).toEqual(result.state);
  });

  it('has no undo, grants no moves and writes nothing on flush', async () => {
    const { session } = await loaded();
    const { state } = session.dispatch({ type: 'DRAW_CARD' });

    expect(session.canUndo()).toBe(false);
    expect(session.undo()).toEqual({ state, outcome: null, rejection: null });
    expect(session.grantAdditionalMoves(5)).toEqual({ state, outcome: null, rejection: null });
    await expect(session.flush()).resolves.toEqual({ state, outcome: null, rejection: null });
  });
});
