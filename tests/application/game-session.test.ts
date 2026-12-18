import { createGameSession } from '@/application/game-session';
import {
  GameSessionNotLoadedError,
  LevelGenerationFailedError,
  LevelNotFoundError,
} from '@/application/errors';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import { generateLevel } from '@/domain/generation/generate-level';
import type { WordBank } from '@/domain/generation/word-bank';
import { gameReducer } from '@/domain/services/game-reducer';
import { initializeGameState } from '@/domain/services/game-initializer';
import { validateGameAction } from '@/domain/services/move-validator';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import {
  categoryCardId,
  cardId,
  categoryId,
  createEngineFixture,
  createFixture,
  engineSolution,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import {
  freshSave,
  generatedLevel,
  HUB_WORD_BANK,
  hubBankSeeds,
  savedGame,
} from '@tests/support/fixtures/generation';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';
import {
  InMemoryGameRepository,
  InMemoryWordBankRepository,
  RecordingLogger,
} from '@tests/support/fakes/in-memory-repositories';

const ASSOCIATION_SPEC: LevelSpec = {
  id: 'level-association',
  name: 'Association Level',
  moves: 10,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [
    [wordCardId('flowers', 'Tulip'), categoryCardId('flowers')],
    [categoryCardId('pets'), wordCardId('pets', 'Dog')],
  ],
  drawPile: [wordCardId('flowers', 'Rose'), wordCardId('pets', 'Cat')],
};

type TestSessionOptions = {
  readonly level?: LevelDefinition;
  /** The active save. Defaults to a fresh game in `level`; `null` means no save. */
  readonly saved?: GameSaveV2 | null;
  readonly logger?: RecordingLogger;
  readonly wordBank?: WordBank;
};

function createTestSession(options: TestSessionOptions = {}) {
  const level = options.level ?? createEngineFixture().level;
  const games = new InMemoryGameRepository(
    options.saved === undefined ? savedGame(level) : options.saved,
  );
  const logger = options.logger ?? new RecordingLogger();
  const wordBank = new InMemoryWordBankRepository(options.wordBank ?? TEST_WORD_BANK);
  const session = createGameSession({ games, wordBank, logger });

  return { session, level, games, logger };
}

/** A save as `createGeneratedGame` would write it for a `gen-` level. */
function generatedSave(): GameSaveV2 {
  const level = { ...createEngineFixture().level, id: 'gen-easy-7' };
  const state = applyDirectly(initializeGameState(level), { type: 'DRAW_CARD' });
  return { level, generation: { seed: 7, difficulty: 'easy', generatorVersion: 1 }, state };
}

function applyDirectly(state: GameState, action: GameAction): GameState {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    throw new Error(`Fixture action rejected: ${validation.rejection.code}`);
  }
  return gameReducer(state, validation.action).state;
}

describe('GameSession.load', () => {
  it('restores a valid saved game for the requested level', async () => {
    const { level } = createEngineFixture();
    const savedState = applyDirectly(initializeGameState(level), { type: 'DRAW_CARD' });
    const { session, games } = createTestSession({ level, saved: savedGame(level, savedState) });

    const result = await session.load(level.id);

    expect(result.restored).toBe(true);
    expect(result.state).toEqual(savedState);
    expect(session.getState()).toBe(result.state);
    expect(games.saveCount).toBe(0);
  });

  it('throws a structured error when the level does not exist', async () => {
    const { session } = createTestSession({ saved: null });

    await expect(session.load('level-missing')).rejects.toBeInstanceOf(LevelNotFoundError);
  });

  it('restores a generated level from the save alone', async () => {
    const saved = generatedSave();
    const { session, games } = createTestSession({ saved });

    const result = await session.load('gen-easy-7');

    expect(result.restored).toBe(true);
    expect(result.level).toBe(saved.level);
    expect(result.generation).toEqual(saved.generation);
    expect(result.state).toBe(saved.state);
    expect(session.getLevel()).toBe(saved.level);
    expect(session.getState()).toBe(saved.state);
    expect(games.saveCount).toBe(0);
  });

  const rebuilt = generatedLevel(7, 'easy');
  // A save of some other level that uses the same categories as `gen-easy-7`.
  const otherSave = savedGame(
    { ...rebuilt, id: 'gen-custom-3' },
    { ...initializeGameState(rebuilt), levelId: 'gen-custom-3' },
  );

  it.each<{ when: string; seed: number; difficulty: 'easy' | 'medium'; saved: GameSaveV2 | null }>([
    { when: 'there is no save', seed: 11, difficulty: 'medium', saved: null },
    { when: 'the save holds another level', seed: 7, difficulty: 'easy', saved: otherSave },
  ])(
    'rebuilds a generated level from its ID and starts it fresh when $when',
    async ({ seed, difficulty, saved }) => {
      // Avoiding the other save's categories would make a different level.
      const avoid = saved?.level.categories.map((category) => category.id);
      if (avoid) {
        expect(generateLevel(seed, difficulty, TEST_WORD_BANK, { avoid })).not.toEqual(
          generateLevel(seed, difficulty, TEST_WORD_BANK),
        );
      }
      const { session, games } = createTestSession({ saved });

      const result = await session.load(`gen-${difficulty}-${seed}`);

      expect(result).toEqual({ ...freshSave(seed, difficulty), restored: false });
      expect(session.getLevel()).toBe(result.level);
      expect(session.getState()).toBe(result.state);
      expect(games.saveCount).toBe(0);
      expect(games.saved).toBe(saved);
    },
  );

  it('rebuilds a generated level when the save cannot be read, and reports the failure', async () => {
    const { session, games, logger } = createTestSession({ saved: null });
    const error = new Error('storage read failed');
    games.failLoad = error;

    const result = await session.load('gen-easy-7');

    expect(result.level).toEqual(rebuilt);
    expect(result.state).toEqual(initializeGameState(rebuilt));
    expect(result.restored).toBe(false);
    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0]?.error).toBe(error);
  });

  it('restarts a rebuilt level with the same definition and generation metadata', async () => {
    const { session, games } = createTestSession({ saved: null });
    await session.load('gen-easy-7');
    await session.dispatch({ type: 'DRAW_CARD' });

    await session.restart();

    expect(games.saved).toEqual(freshSave(7, 'easy'));
  });

  it('fails to rebuild when the seed in the ID makes no level, without trying another', async () => {
    const [seed] = hubBankSeeds('NO_COMPATIBLE_CATEGORIES', 1);
    const { session, games } = createTestSession({ saved: null, wordBank: HUB_WORD_BANK });

    const error: unknown = await session
      .load(`gen-easy-${seed}`)
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({
      name: 'LevelGenerationFailedError',
      difficulty: 'easy',
      reason: 'NO_COMPATIBLE_CATEGORIES',
    });
    expect(error).toBeInstanceOf(LevelGenerationFailedError);
    expect(games.saveCount).toBe(0);
  });

  it('reports a malformed generated level ID as not found', async () => {
    const { session } = createTestSession({ saved: null });

    await expect(session.load('gen-easy-x')).rejects.toBeInstanceOf(LevelNotFoundError);
  });

  it('reports a custom level with no save as not found, since its settings are not kept', async () => {
    const { session } = createTestSession({ saved: null });

    await expect(session.load('gen-custom-7')).rejects.toBeInstanceOf(LevelNotFoundError);
  });

  it('keeps the definition and generation metadata in every later save', async () => {
    const saved = generatedSave();
    const { session, games } = createTestSession({ saved });
    await session.load('gen-easy-7');
    const expected = () => ({
      level: saved.level,
      generation: saved.generation,
      state: session.getState(),
    });

    await session.dispatch({ type: 'RECYCLE_WASTE' });
    await session.dispatch({ type: 'DRAW_CARD' });
    expect(games.saved).toEqual(expected());

    await session.grantAdditionalMoves(5);
    expect(games.saved).toEqual(expected());

    await session.flush();
    expect(games.saved).toEqual(expected());

    await session.restart();
    expect(games.saved).toEqual(expected());
    expect(session.getState()).toEqual(initializeGameState(saved.level));
  });

  it('throws when the session is used before loading', () => {
    const { session } = createTestSession();

    expect(() => session.getLevel()).toThrow(GameSessionNotLoadedError);
    expect(() => session.getState()).toThrow(GameSessionNotLoadedError);
  });
});

describe('GameSession.dispatch', () => {
  it('applies a valid action, updates the session, and saves the new state', async () => {
    const { session, level, games } = createTestSession();
    await session.load(level.id);
    const before = session.getState();

    const result = await session.dispatch({ type: 'DRAW_CARD' });

    expect(result.rejection).toBeNull();
    expect(result.outcome).toEqual({ kind: 'APPLIED' });
    expect(result.state.movesRemaining).toBe(before.movesRemaining - 1);
    expect(result.state.wastePile).toHaveLength(1);
    expect(session.getState()).toBe(result.state);
    expect(games.saveCount).toBe(1);
    expect(games.saved?.state).toBe(result.state);
  });

  it('rejects an invalid action without changing state or saving', async () => {
    const { session, level, games } = createTestSession();
    await session.load(level.id);
    const before = session.getState();

    const result = await session.dispatch({ type: 'RECYCLE_WASTE' });

    expect(result.outcome).toBeNull();
    expect(result.rejection?.code).toBe('DRAW_PILE_NOT_EMPTY');
    expect(result.state).toBe(before);
    expect(session.getState()).toBe(before);
    expect(games.saveCount).toBe(0);
  });

  it('applies and persists an incorrect association', async () => {
    const { level } = createFixture(ASSOCIATION_SPEC);
    const { session, games } = createTestSession({ level });
    await session.load(level.id);

    await session.dispatch({
      type: 'ACTIVATE_CATEGORY',
      cardId: cardId(categoryCardId('flowers')),
      slotIndex: 0,
    });
    const beforeAssign = session.getState();
    const result = await session.dispatch({
      type: 'ASSIGN_WORD',
      cardId: cardId(wordCardId('pets', 'Dog')),
      slotIndex: 0,
    });

    expect(result.outcome).toEqual({
      kind: 'INCORRECT_ASSOCIATION',
      cardId: cardId(wordCardId('pets', 'Dog')),
      wordCategoryId: categoryId('pets'),
      slotCategoryId: categoryId('flowers'),
    });
    expect(result.state.movesRemaining).toBe(beforeAssign.movesRemaining - 1);
    expect(result.state.tableau[1]?.[result.state.tableau[1].length - 1]).toBe(
      cardId(wordCardId('pets', 'Dog')),
    );
    expect(games.saveCount).toBe(2);
    expect(games.saved?.state).toBe(result.state);
  });

  it('completes the level with the engine solution and saves every action', async () => {
    const { session, level, games, logger } = createTestSession();
    await session.load(level.id);

    let finalResult: Awaited<ReturnType<typeof session.dispatch>> | undefined;
    for (const action of engineSolution()) {
      finalResult = await session.dispatch(action);
    }

    expect(finalResult?.outcome).toEqual({
      kind: 'CATEGORY_COMPLETED',
      categoryId: categoryId('colors'),
      levelCompleted: true,
    });
    expect(finalResult?.state.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
    expect(games.saveCount).toBe(engineSolution().length);
    expect(logger.warnings).toEqual([]);
  });

  it('applies gameplay and surfaces a failed save', async () => {
    const { session, level, games, logger } = createTestSession();
    await session.load(level.id);
    const error = new Error('storage write failed');
    games.failSave = error;

    const result = await session.dispatch({ type: 'DRAW_CARD' });

    expect(result.rejection).toBeNull();
    expect(result.state.movesRemaining).toBe(level.moves - 1);
    expect(session.getState()).toBe(result.state);
    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0]?.error).toBe(error);
  });

  it('completes the level and logs the failure when the save fails on the winning move', async () => {
    const { session, level, games, logger } = createTestSession();
    await session.load(level.id);
    const solution = engineSolution();

    for (const action of solution.slice(0, -1)) {
      await session.dispatch(action);
    }

    const error = new Error('storage write failed');
    games.failSave = error;
    const result = await session.dispatch(solution[solution.length - 1]);

    expect(result.state.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0]?.error).toBe(error);
  });

  it('rejects gameplay actions after completion without saving', async () => {
    const { session, level, games } = createTestSession();
    await session.load(level.id);
    for (const action of engineSolution()) {
      await session.dispatch(action);
    }
    const saveCount = games.saveCount;
    const before = session.getState();

    const result = await session.dispatch({ type: 'DRAW_CARD' });

    expect(result.rejection?.code).toBe('LEVEL_COMPLETED');
    expect(result.state).toBe(before);
    expect(games.saveCount).toBe(saveCount);
  });

  it('throws when dispatching before loading', async () => {
    const { session } = createTestSession();

    await expect(session.dispatch({ type: 'DRAW_CARD' })).rejects.toBeInstanceOf(
      GameSessionNotLoadedError,
    );
  });
});

describe('GameSession.restart', () => {
  it('resets the level and saves the fresh state', async () => {
    const { session, level, games } = createTestSession();
    await session.load(level.id);
    await session.dispatch({ type: 'DRAW_CARD' });
    const saveCountBeforeRestart = games.saveCount;

    const result = await session.restart();

    expect(result.outcome).toBeNull();
    expect(result.rejection).toBeNull();
    expect(result.state).toEqual(initializeGameState(level));
    expect(session.getState()).toBe(result.state);
    expect(games.saveCount).toBe(saveCountBeforeRestart + 1);
    expect(games.saved?.state).toBe(result.state);
  });

  it('surfaces and logs a failed save while still resetting', async () => {
    const { session, level, games, logger } = createTestSession();
    await session.load(level.id);
    const error = new Error('storage write failed');
    games.failSave = error;

    const result = await session.restart();

    expect(result.state).toEqual(initializeGameState(level));
    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0]?.error).toBe(error);
  });

  it('throws when restarting before loading', async () => {
    const { session } = createTestSession();

    await expect(session.restart()).rejects.toBeInstanceOf(GameSessionNotLoadedError);
  });
});

describe('GameSession.grantAdditionalMoves', () => {
  it('grants moves and returns an out-of-moves game to PLAYING', async () => {
    const { level } = createEngineFixture();
    const outOfMoves: GameState = {
      ...initializeGameState(level),
      movesRemaining: 0,
      status: GAME_STATUS.OUT_OF_MOVES,
    };
    const { session, games } = createTestSession({ level, saved: savedGame(level, outOfMoves) });
    await session.load(level.id);

    const result = await session.grantAdditionalMoves(5);

    expect(result.outcome).toEqual({ kind: 'MOVES_GRANTED', amount: 5 });
    expect(result.rejection).toBeNull();
    expect(result.state.movesRemaining).toBe(5);
    expect(result.state.status).toBe(GAME_STATUS.PLAYING);
    expect(games.saveCount).toBe(1);
    expect(games.saved?.state).toBe(result.state);
  });

  it('rejects a non-positive amount without saving', async () => {
    const { session, level, games } = createTestSession();
    await session.load(level.id);
    const before = session.getState();

    const result = await session.grantAdditionalMoves(0);

    expect(result.rejection?.code).toBe('INVALID_MOVE_AMOUNT');
    expect(result.state).toBe(before);
    expect(games.saveCount).toBe(0);
  });

  it('rejects granting moves after level completion without saving', async () => {
    const { session, level, games } = createTestSession();
    await session.load(level.id);
    for (const action of engineSolution()) {
      await session.dispatch(action);
    }
    const saveCount = games.saveCount;
    const before = session.getState();

    const result = await session.grantAdditionalMoves(5);

    expect(result.rejection?.code).toBe('LEVEL_COMPLETED');
    expect(result.state).toBe(before);
    expect(games.saveCount).toBe(saveCount);
  });

  it('throws when granting moves before loading', async () => {
    const { session } = createTestSession();

    await expect(session.grantAdditionalMoves(5)).rejects.toBeInstanceOf(GameSessionNotLoadedError);
  });
});

describe('GameSession.flush', () => {
  it('saves its current state', async () => {
    const { session, level, games } = createTestSession();
    await session.load(level.id);
    const saveCountBefore = games.saveCount;
    const state = session.getState();

    const result = await session.flush();

    expect(games.saveCount).toBe(saveCountBefore + 1);
    expect(games.saved?.state).toBe(state);
  });

  it('rejects before load', async () => {
    const { session } = createTestSession();

    await expect(session.flush()).rejects.toBeInstanceOf(GameSessionNotLoadedError);
  });
});

describe('GameSession.flush concurrency', () => {
  it('does not overwrite a state applied while the flush save is in flight', async () => {
    const { session, level, games } = createTestSession();
    await session.load(level.id);

    let releaseFirstSave: () => void = () => undefined;
    const firstSaveGate = new Promise<void>((resolve) => {
      releaseFirstSave = resolve;
    });
    const originalSave = games.save.bind(games);
    let saveCalls = 0;
    games.save = async (save) => {
      saveCalls += 1;
      if (saveCalls === 1) {
        await firstSaveGate;
      }
      return originalSave(save);
    };

    const flushPromise = session.flush();
    const dispatched = await session.dispatch({ type: 'DRAW_CARD' });
    releaseFirstSave();
    await flushPromise;

    expect(dispatched.rejection).toBeNull();
    expect(session.getState()).toBe(dispatched.state);
  });
});
