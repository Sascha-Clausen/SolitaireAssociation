import { flushGame } from '@/application/use-cases/flush-game';
import { initializeGameState } from '@/domain/services/game-initializer';
import { createEngineFixture } from '@tests/support/fixtures/engine';
import { savedGame } from '@tests/support/fixtures/generation';
import {
  InMemoryGameRepository,
  RecordingLogger,
} from '@tests/support/fakes/in-memory-repositories';

describe('flushGame', () => {
  it('saves the supplied state', async () => {
    const { level } = createEngineFixture();
    const games = new InMemoryGameRepository();
    const state = initializeGameState(level);
    const save = savedGame(level, state);

    const result = await flushGame({ games }, save);

    expect(result.state).toBe(state);
    expect(games.saveCount).toBe(1);
    expect(games.saved).toEqual(save);
  });

  it('still returns the state when the save fails', async () => {
    const { level } = createEngineFixture();
    const games = new InMemoryGameRepository();
    const state = initializeGameState(level);
    const save = savedGame(level, state);
    games.failSave = new Error('disk full');

    const result = await flushGame({ games }, save);

    expect(result.state).toBe(state);
  });

  it('logs a save failure', async () => {
    const { level } = createEngineFixture();
    const games = new InMemoryGameRepository();
    const logger = new RecordingLogger();
    const state = initializeGameState(level);
    const save = savedGame(level, state);
    games.failSave = new Error('disk full');

    await flushGame({ games, logger }, save);

    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0].message).toBe('Failed to saveGame.');
    expect(logger.warnings[0].error).toBe(games.failSave);
  });
});
