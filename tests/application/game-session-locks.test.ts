import { createGameSession } from '@/application/game-session';
import { initializeGameState } from '@/domain/services/game-initializer';
import { cardId } from '@tests/support/fixtures/engine';
import { savedGame } from '@tests/support/fixtures/generation';
import {
  COLORS,
  CAT,
  FLOWERS,
  PETS,
  ROSE,
  TOP_LOCK_SPEC,
  createLockFixture,
} from '@tests/support/fixtures/locks';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';
import {
  InMemoryGameRepository,
  InMemoryWordBankRepository,
} from '@tests/support/fakes/in-memory-repositories';

async function loadedSession() {
  const { level } = createLockFixture(TOP_LOCK_SPEC);
  const games = new InMemoryGameRepository(savedGame(level));
  const session = createGameSession({
    games,
    wordBank: new InMemoryWordBankRepository(TEST_WORD_BANK),
  });
  await session.load(level.id);
  return { session, level, games };
}

describe('GameSession with locks', () => {
  it('un-collects a key when the move that exposed it is undone', async () => {
    const { session } = await loadedSession();
    await session.dispatch({ type: 'ACTIVATE_CATEGORY', cardId: cardId(PETS), slotIndex: 0 });
    expect(session.getState().collectedKeyIds).toEqual([CAT]);
    expect(session.getState().cards[cardId(CAT)].faceUp).toBe(true);

    await session.undo();

    expect(session.getState().collectedKeyIds).toEqual([]);
    expect(session.getState().cards[cardId(CAT)].faceUp).toBe(false);
  });

  it('closes a lock again when the move that opened it is undone', async () => {
    const { session } = await loadedSession();
    await session.dispatch({ type: 'ACTIVATE_CATEGORY', cardId: cardId(PETS), slotIndex: 0 });
    await session.dispatch({ type: 'ACTIVATE_CATEGORY', cardId: cardId(FLOWERS), slotIndex: 1 });
    expect(session.getState().cards[cardId(COLORS)].faceUp).toBe(true);
    expect(session.getState().collectedKeyIds).toEqual([CAT, ROSE]);

    await session.undo();

    expect(session.getState().cards[cardId(COLORS)].faceUp).toBe(false);
    expect(session.getState().collectedKeyIds).toEqual([CAT]);
  });

  it('resets every lock and collected key on restart', async () => {
    const { session, level } = await loadedSession();
    await session.dispatch({ type: 'ACTIVATE_CATEGORY', cardId: cardId(FLOWERS), slotIndex: 0 });
    expect(session.getState().collectedKeyIds).toEqual([ROSE]);

    const result = await session.restart();

    expect(result.state).toEqual(initializeGameState(level));
    expect(result.state.collectedKeyIds).toEqual([]);
    expect(result.state.cards[cardId(COLORS)].faceUp).toBe(false);
  });

  it('keeps the collected keys in the autosave', async () => {
    const { session, games } = await loadedSession();

    await session.dispatch({ type: 'ACTIVATE_CATEGORY', cardId: cardId(FLOWERS), slotIndex: 0 });

    expect(games.saved?.state.collectedKeyIds).toEqual([ROSE]);
  });
});
