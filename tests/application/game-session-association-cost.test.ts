import type { AssociationCost } from '@/application/association-cost';
import { createGameSession } from '@/application/game-session';
import type { UndoMode } from '@/application/undo-mode';
import type { GameAction } from '@/domain/models/game-action';
import { initializeGameState } from '@/domain/services/game-initializer';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import {
  cardId,
  categoryCardId,
  createEngineFixture,
  wordCardId,
} from '@tests/support/fixtures/engine';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';
import {
  EMPTY_TEST_PROGRESS,
  InMemoryGameRepository,
  InMemoryLevelRepository,
  InMemoryProgressRepository,
  InMemoryWordBankRepository,
} from '@tests/support/fakes/in-memory-repositories';

// docs/game-rules.md §9 and §10.6: the Wrong association option, read at each action.

const ACTIVATE_FLOWERS: GameAction = {
  type: 'ACTIVATE_CATEGORY',
  cardId: cardId(categoryCardId('flowers')),
  slotIndex: 0,
};
const WRONG_RED: GameAction = {
  type: 'ASSIGN_WORD',
  cardId: cardId(wordCardId('colors', 'Red')),
  slotIndex: 0,
};

type Settings = { cost?: AssociationCost; undoMode?: UndoMode };

async function loadedSession(settings: Settings | null, moves?: number) {
  const fixture = createEngineFixture();
  const level = moves === undefined ? fixture.level : { ...fixture.level, moves };
  const session = createGameSession({
    levels: new InMemoryLevelRepository([level]),
    games: new InMemoryGameRepository(),
    progress: new InMemoryProgressRepository(EMPTY_TEST_PROGRESS),
    wordBank: new InMemoryWordBankRepository(TEST_WORD_BANK),
    ...(settings === null
      ? {}
      : {
          getAssociationCost: () => settings.cost ?? 'charge',
          getUndoMode: () => settings.undoMode ?? 'charge',
        }),
  });
  await session.load(level.id);
  return { session, initial: initializeGameState(level) };
}

describe('GameSession incorrect association cost', () => {
  it('charges one move when no option is given', async () => {
    const { session, initial } = await loadedSession(null);
    await session.dispatch(ACTIVATE_FLOWERS);
    await session.dispatch(WRONG_RED);

    expect(session.getState().movesRemaining).toBe(initial.movesRemaining - 2);
  });

  it('costs nothing and still reports the association when free', async () => {
    const { session, initial } = await loadedSession({ cost: 'free' });
    await session.dispatch(ACTIVATE_FLOWERS);
    const result = await session.dispatch(WRONG_RED);

    expect(result.outcome?.kind).toBe('INCORRECT_ASSOCIATION');
    expect(session.getState().movesRemaining).toBe(initial.movesRemaining - 1);
  });

  it('reads the option at each action, so a change applies mid-game', async () => {
    const settings: Settings = { cost: 'free' };
    const { session, initial } = await loadedSession(settings);
    await session.dispatch(ACTIVATE_FLOWERS);
    await session.dispatch(WRONG_RED);
    settings.cost = 'charge';
    await session.dispatch(WRONG_RED);

    expect(session.getState().movesRemaining).toBe(initial.movesRemaining - 2);
  });

  it('keeps playing on the last move when free', async () => {
    const { session } = await loadedSession({ cost: 'free' }, 2);
    await session.dispatch(ACTIVATE_FLOWERS);
    await session.dispatch(WRONG_RED);

    expect(session.getState().movesRemaining).toBe(1);
    expect(session.getState().status).toBe(GAME_STATUS.PLAYING);
  });

  it('adds no undo snapshot for a free association', async () => {
    const { session } = await loadedSession({ cost: 'free' });
    await session.dispatch(ACTIVATE_FLOWERS);
    await session.dispatch(WRONG_RED);
    await session.undo();

    expect(session.canUndo()).toBe(false);
  });

  it('loses no move for good with refund undo and free associations', async () => {
    const { session, initial } = await loadedSession({ cost: 'free', undoMode: 'refund' });
    await session.dispatch(ACTIVATE_FLOWERS);
    await session.dispatch(WRONG_RED);
    await session.undo();

    expect(session.getState().movesRemaining).toBe(initial.movesRemaining);
  });
});
