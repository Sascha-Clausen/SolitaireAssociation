import { flushGame } from '@/application/use-cases/flush-game';
import { initializeGameState } from '@/domain/services/game-initializer';
import { createEngineFixture } from '../../fixtures/engine';
import { InMemoryGameRepository, RecordingLogger } from '../../fakes/in-memory-repositories';

describe('flushGame', () => {
  it('saves the supplied state', async () => {
    const { level } = createEngineFixture();
    const games = new InMemoryGameRepository();
    const state = initializeGameState(level);

    const result = await flushGame({ games }, state);

    expect(result.state).toBe(state);
    expect(result.failures).toHaveLength(0);
    expect(games.saveCount).toBe(1);
    expect(games.saved).toBe(state);
  });

  it('reports a save failure', async () => {
    const { level } = createEngineFixture();
    const games = new InMemoryGameRepository();
    const state = initializeGameState(level);
    games.failSave = new Error('disk full');

    const result = await flushGame({ games }, state);

    expect(result.failures).toHaveLength(1);
    expect(result.failures[0].operation).toBe('saveGame');
    expect(result.failures[0].error).toBe(games.failSave);
  });

  it('logs a save failure', async () => {
    const { level } = createEngineFixture();
    const games = new InMemoryGameRepository();
    const logger = new RecordingLogger();
    const state = initializeGameState(level);
    games.failSave = new Error('disk full');

    await flushGame({ games, logger }, state);

    expect(logger.warnings).toHaveLength(1);
    expect(logger.warnings[0].message).toBe('Failed to saveGame.');
    expect(logger.warnings[0].error).toBe(games.failSave);
  });
});
