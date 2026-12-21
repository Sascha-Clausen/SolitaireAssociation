import { GameSessionNotLoadedError } from '@/application/errors';
import { createGameSession } from '@/application/game-session';
import type { UndoMode } from '@/application/undo-mode';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { initializeGameState } from '@/domain/services/game-initializer';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import {
  cardId,
  categoryCardId,
  createEngineFixture,
  wordCardId,
} from '@tests/support/fixtures/engine';
import { savedGame } from '@tests/support/fixtures/generation';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';
import {
  InMemoryGameRepository,
  InMemoryWordBankRepository,
} from '@tests/support/fakes/in-memory-repositories';
import { withSavedWords } from '@tests/support/fixtures/saved-words';
import { createStuckFixture } from '@tests/support/fixtures/stuck';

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

type UndoOptions = { readonly mode: UndoMode; readonly depth?: number };

async function loadedSession(undoMode?: UndoMode | UndoOptions, moves?: number) {
  const fixture = createEngineFixture();
  const level = moves === undefined ? fixture.level : { ...fixture.level, moves };
  const games = new InMemoryGameRepository(savedGame(level));
  const session = createGameSession({
    games,
    wordBank: new InMemoryWordBankRepository(TEST_WORD_BANK),
    ...(undoMode === undefined ? {} : undoOptionsOf(undoMode)),
  });
  await session.load(level.id);
  return { session, level, games, initial: initializeGameState(level) };
}

function undoOptionsOf(undo: UndoMode | UndoOptions) {
  const options = typeof undo === 'string' ? { mode: undo } : undo;
  return {
    getUndoMode: () => options.mode,
    ...(options.depth === undefined ? {} : { getUndoDepth: () => options.depth as number }),
  };
}

describe('GameSession undo', () => {
  it('has nothing to undo after a load', async () => {
    const { session } = await loadedSession();

    expect(session.canUndo()).toBe(false);
  });

  it('can undo after a card movement', async () => {
    const { session } = await loadedSession();

    await session.dispatch({ type: 'DRAW_CARD' });

    expect(session.canUndo()).toBe(true);
  });

  it('adds nothing for a rejected action', async () => {
    const { session } = await loadedSession();

    await session.dispatch({ type: 'RECYCLE_WASTE' });

    expect(session.canUndo()).toBe(false);
  });

  it('adds nothing for an incorrect association', async () => {
    const { session } = await loadedSession();
    await session.dispatch(ACTIVATE_FLOWERS);
    await session.dispatch(WRONG_RED);
    await session.undo();

    expect(session.canUndo()).toBe(false);
  });

  it('defaults to charge mode and skips incorrect associations', async () => {
    const { session, initial } = await loadedSession();
    await session.dispatch(ACTIVATE_FLOWERS);
    await session.dispatch(WRONG_RED);

    const result = await session.undo();

    expect(result.state).toEqual({ ...initial, movesRemaining: initial.movesRemaining - 2 });
    expect(session.getState()).toBe(result.state);
    expect(result.outcome).toBeNull();
    expect(result.rejection).toBeNull();
  });

  it('refund mode gives the undone move back', async () => {
    const { session, initial } = await loadedSession('refund');
    await session.dispatch(ACTIVATE_FLOWERS);
    await session.dispatch(WRONG_RED);

    const result = await session.undo();

    expect(result.state).toEqual({ ...initial, movesRemaining: initial.movesRemaining - 1 });
  });

  it('keeps granted moves and the history across a grant', async () => {
    const { session, initial } = await loadedSession();
    await session.dispatch({ type: 'DRAW_CARD' });
    await session.grantAdditionalMoves(5);

    expect(session.canUndo()).toBe(true);
    const result = await session.undo();

    expect(result.state).toEqual({ ...initial, movesRemaining: initial.movesRemaining + 4 });
  });

  it('walks back to the initial deal, then does nothing and saves nothing', async () => {
    const { session, games, initial } = await loadedSession('refund');
    await session.dispatch(ACTIVATE_FLOWERS);
    await session.dispatch({ type: 'DRAW_CARD' });
    await session.undo();
    await session.undo();
    expect(session.getState()).toEqual(initial);

    games.saveCount = 0;
    const result = await session.undo();

    expect(result.state).toEqual(initial);
    expect(games.saveCount).toBe(0);
  });

  it('clears the history on restart and on load', async () => {
    const { session, level } = await loadedSession();
    await session.dispatch({ type: 'DRAW_CARD' });
    await session.restart();
    expect(session.canUndo()).toBe(false);

    await session.dispatch({ type: 'DRAW_CARD' });
    await session.load(level.id);
    expect(session.canUndo()).toBe(false);
  });

  it('follows the mode at out of moves', async () => {
    const charge = await loadedSession('charge', 1);
    await charge.session.dispatch(ACTIVATE_FLOWERS);
    expect(charge.session.getState().status).toBe(GAME_STATUS.OUT_OF_MOVES);
    expect(charge.session.canUndo()).toBe(false);

    const refund = await loadedSession('refund', 1);
    await refund.session.dispatch(ACTIVATE_FLOWERS);
    expect(refund.session.canUndo()).toBe(true);
    const result = await refund.session.undo();
    expect(result.state.status).toBe(GAME_STATUS.PLAYING);
    expect(result.state.movesRemaining).toBe(1);
  });

  it('throws when undoing before loading', async () => {
    const session = createGameSession({
      games: new InMemoryGameRepository(),
      wordBank: new InMemoryWordBankRepository(TEST_WORD_BANK),
    });

    await expect(session.undo()).rejects.toBeInstanceOf(GameSessionNotLoadedError);
    expect(session.canUndo()).toBe(false);
  });

  it('reads the undo mode at each undo, so a change applies mid-game', async () => {
    const fixture = createEngineFixture();
    let mode: UndoMode = 'charge';
    const session = createGameSession({
      games: new InMemoryGameRepository(savedGame(fixture.level)),
      wordBank: new InMemoryWordBankRepository(TEST_WORD_BANK),
      getUndoMode: () => mode,
    });
    const loaded = await session.load(fixture.level.id);
    const start = loaded.state.movesRemaining;
    await session.dispatch({ type: 'DRAW_CARD' });
    await session.dispatch({ type: 'RECYCLE_WASTE' });

    const charged = await session.undo();
    mode = 'refund';
    const refunded = await session.undo();

    expect(charged.state.movesRemaining).toBe(start - 2);
    expect(refunded.state.movesRemaining).toBe(start - 1);
  });

  it('keeps at most the undo depth it reads', async () => {
    const { session } = await loadedSession({ mode: 'charge', depth: 2 });
    await session.dispatch({ type: 'DRAW_CARD' });
    await session.dispatch({ type: 'RECYCLE_WASTE' });
    await session.dispatch({ type: 'DRAW_CARD' });

    await session.undo();
    await session.undo();

    expect(session.canUndo()).toBe(false);
  });
});

describe('GameSession undo and saved words (docs/game-rules.md §10.6)', () => {
  async function sessionOn(level: LevelDefinition, state: GameState, mode: UndoMode) {
    const session = createGameSession({
      games: new InMemoryGameRepository(savedGame(level, state)),
      wordBank: new InMemoryWordBankRepository(TEST_WORD_BANK),
      getUndoMode: () => mode,
    });
    await session.load(level.id);
    return session;
  }

  it.each([
    ['charge', 38],
    ['refund', 39],
  ] as const)('undoes a Send back in %s mode', async (mode, moves) => {
    const { level, state } = createStuckFixture();
    const session = await sessionOn(level, state, mode);
    await session.dispatch({ type: 'SEND_BACK_CATEGORY', slotIndex: 0 });

    const result = await session.undo();

    expect(result.state).toEqual({ ...state, movesRemaining: moves });
  });

  it('puts the saved words back on the card when its activation is undone', async () => {
    const fixture = createEngineFixture();
    const flowers = cardId(categoryCardId('flowers'));
    const rose = cardId(wordCardId('flowers', 'Rose'));
    const state = withSavedWords(fixture.state, flowers, [rose]);
    const session = await sessionOn(fixture.level, state, 'refund');
    await session.dispatch(ACTIVATE_FLOWERS);

    const result = await session.undo();

    expect(result.state).toEqual(state);
    expect(result.state.savedWordIds).toEqual({ [flowers]: [rose] });
  });
});
