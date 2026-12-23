import * as selectLevel from '@/application/use-cases/select-level';
import { DEFAULT_CUSTOM_SETTINGS } from '@/domain/generation/custom-settings';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { initializeGameState } from '@/domain/services/game-initializer';
import {
  createAppServices,
  type CompositionRoot,
} from '@/infrastructure/services/composition-root';
import { RecordingLogger } from '@tests/support/fakes/in-memory-repositories';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';

const { bestCandidate } = selectLevel;

/** The levels the generator picked, in order. */
let generated: LevelDefinition[] = [];

beforeEach(() => {
  generated = [];
  jest.spyOn(selectLevel, 'bestCandidate').mockImplementation((candidates, settings) => {
    const best = bestCandidate(candidates, settings);
    generated.push(best.level);
    return best;
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

/**
 * Services with one saved Easy game, so the next game avoids its categories and a rebuild from the
 * next game's ID would give a different level.
 */
async function setup() {
  const storage = new MemoryStorage();
  let seed = 7;
  const services = createAppServices({
    storage,
    logger: new RecordingLogger(),
    seedSource: () => seed,
    options: { candidateLimit: 1, branchLimit: 1 },
  });
  const first = await services.createGeneratedGame('easy');
  await services.loadActiveSave();
  seed = 8;

  return { storage, services, firstLevelId: first.levelId };
}

type Create = (services: CompositionRoot) => Promise<{ readonly levelId: string }>;

const CREATE: readonly (readonly [string, Create])[] = [
  ['easy', (services) => services.createGeneratedGame('easy')],
  ['medium', (services) => services.createGeneratedGame('medium')],
  ['hard', (services) => services.createGeneratedGame('hard')],
  ['custom', (services) => services.createCustomGame(DEFAULT_CUSTOM_SETTINGS)],
];

describe('a new game whose first save fails', () => {
  describe.each([
    ['the write fails', false],
    ['the write and the later read fail', true],
  ])('when %s', (_failure, failRead) => {
    it.each(CREATE)('opens the %s level that was generated, playable', async (_mode, create) => {
      const { storage, services } = await setup();
      storage.failSet = new Error('write failed');

      const { levelId } = await create(services);
      if (failRead) {
        storage.failGet = new Error('read failed');
      }
      const session = services.createSession();
      const loaded = await session.load(levelId);

      const level = generated.at(-1);
      expect(loaded.level).toEqual(level);
      expect(loaded.state).toEqual(initializeGameState(loaded.level));
      expect(session.dispatch({ type: 'DRAW_CARD' }).rejection).toBeNull();
    });
  });

  it('opens a new game while its save is still waiting on storage', async () => {
    const { storage, services } = await setup();
    jest.spyOn(storage, 'setItem').mockReturnValue(new Promise<void>(() => undefined));

    const { levelId } = await services.createGeneratedGame('easy');
    const loaded = await services.createSession().load(levelId);

    expect(loaded.level).toEqual(generated.at(-1));
  });

  it('restores the played game on the next load, not the fresh one', async () => {
    const { storage, services } = await setup();
    storage.failSet = new Error('write failed');
    const { levelId } = await services.createCustomGame(DEFAULT_CUSTOM_SETTINGS);
    const session = services.createSession();
    await session.load(levelId);
    storage.failSet = null;
    const played = session.dispatch({ type: 'DRAW_CARD' }).state;

    const loaded = await services.createSession().load(levelId);

    expect(loaded.restored).toBe(true);
    expect(loaded.state).toEqual(played);
  });

  it('still restores the older game when it is asked for', async () => {
    const { storage, services, firstLevelId } = await setup();
    storage.failSet = new Error('write failed');
    await services.createGeneratedGame('medium');

    const loaded = await services.createSession().load(firstLevelId);

    expect(loaded.restored).toBe(true);
    expect(loaded.level).toEqual(generated[0]);
  });
});
