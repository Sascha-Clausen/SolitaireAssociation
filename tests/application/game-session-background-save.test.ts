import { createGameSession } from '@/application/game-session';
import type { GameSession } from '@/application/game-session';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import { createEngineFixture } from '@tests/support/fixtures/engine';
import { savedGame } from '@tests/support/fixtures/generation';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';
import {
  InMemoryGameRepository,
  InMemoryWordBankRepository,
} from '@tests/support/fakes/in-memory-repositories';

/** A loaded session whose saves from now on never finish. */
async function sessionWithHangingSave() {
  const { level } = createEngineFixture();
  const games = new InMemoryGameRepository(savedGame(level));
  const session = createGameSession({
    games,
    wordBank: new InMemoryWordBankRepository(TEST_WORD_BANK),
  });
  await session.load(level.id);
  const save = jest.fn((_save: GameSaveV2) => new Promise<void>(() => undefined));
  games.save = save;
  return { session, save, moves: session.getState().movesRemaining };
}

describe('GameSession with a save that never finishes', () => {
  it('spends one move for each of two actions dispatched without waiting', async () => {
    const { session, save, moves } = await sessionWithHangingSave();

    void session.dispatch({ type: 'DRAW_CARD' });
    void session.dispatch({ type: 'RECYCLE_WASTE' });

    expect(session.getState().movesRemaining).toBe(moves - 2);
    expect(save.mock.lastCall?.[0].state).toBe(session.getState());
  });

  it.each<{ name: string; run: (session: GameSession) => unknown; change: number; waste: number }>([
    // Undo takes the draw back but keeps its cost.
    { name: 'undo', run: (session) => session.undo(), change: -1, waste: 0 },
    { name: 'restart', run: (session) => session.restart(), change: 0, waste: 0 },
    { name: 'grant', run: (session) => session.grantAdditionalMoves(5), change: 4, waste: 1 },
  ])('changes the state at once on $name', async ({ run, change, waste }) => {
    const { session, save, moves } = await sessionWithHangingSave();
    void session.dispatch({ type: 'DRAW_CARD' });
    expect(session.getState().movesRemaining).toBe(moves - 1);

    void run(session);

    expect(session.getState().movesRemaining).toBe(moves + change);
    expect(session.getState().wastePile).toHaveLength(waste);
    expect(save).toHaveBeenCalledTimes(2);
  });
});
