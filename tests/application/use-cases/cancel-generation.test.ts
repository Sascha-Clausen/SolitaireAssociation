import { GenerationCancelledError } from '@/application/errors';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import type { SeedSource } from '@/application/ports/seed-source';
import { createCustomGame } from '@/application/use-cases/create-custom-game';
import { createGeneratedGame } from '@/application/use-cases/create-generated-game';
import type { SelectionSettings } from '@/application/use-cases/select-level';
import { DEFAULT_CUSTOM_SETTINGS } from '@/domain/generation/custom-settings';
import { freshSave } from '@tests/support/fixtures/generation';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';
import {
  FakeGenerationClock,
  InMemoryCustomSettingsRepository,
  InMemoryGameRepository,
  InMemoryWordBankRepository,
  RecordingLogger,
} from '@tests/support/fakes/in-memory-repositories';

type Setup = {
  readonly seedSource: SeedSource;
  readonly clock?: FakeGenerationClock;
  readonly selection: SelectionSettings;
};

/** Both use cases that search for a level, started with a saved game. */
function setup(saved: GameSaveV2) {
  const games = new InMemoryGameRepository(saved);
  const logger = new RecordingLogger();
  const dependencies = ({ seedSource, clock, selection }: Setup) => ({
    games,
    logger,
    wordBank: new InMemoryWordBankRepository(TEST_WORD_BANK),
    customSettings: new InMemoryCustomSettingsRepository(),
    seedSource,
    clock: clock ?? new FakeGenerationClock(),
    selection,
  });

  return { games, logger, dependencies };
}

/** Aborts the request the first time the search yields to the UI. */
class CancellingClock extends FakeGenerationClock {
  constructor(private readonly controller: AbortController) {
    super();
  }

  override async yield(): Promise<void> {
    await super.yield();
    this.controller.abort();
  }
}

/** Seeds 1, 2, 3, … */
function countingSeeds() {
  let seed = 0;
  return jest.fn(() => (seed += 1));
}

describe.each([
  [
    'createGeneratedGame',
    (deps: Parameters<typeof createGeneratedGame>[0], signal: AbortSignal) =>
      createGeneratedGame(deps, 'easy', signal),
  ],
  [
    'createCustomGame',
    (deps: Parameters<typeof createCustomGame>[0], signal: AbortSignal) =>
      createCustomGame(deps, DEFAULT_CUSTOM_SETTINGS, signal),
  ],
])('cancelling %s', (_name, create) => {
  it('stops between seeds after a level was found, and saves nothing', async () => {
    const saved = freshSave(7, 'hard');
    const { games, logger, dependencies } = setup(saved);
    const controller = new AbortController();
    const seedSource = countingSeeds();

    const request = create(
      dependencies({
        seedSource,
        clock: new CancellingClock(controller),
        selection: { candidates: 10, branches: 1 },
      }),
      controller.signal,
    );

    await expect(request).rejects.toBeInstanceOf(GenerationCancelledError);
    expect(seedSource).toHaveBeenCalledTimes(1);
    expect(games.saveCount).toBe(0);
    expect(games.saved).toBe(saved);
    expect(logger.warnings).toEqual([]);
  });

  it('draws no seed for a request cancelled before the search', async () => {
    const saved = freshSave(7, 'hard');
    const { games, dependencies } = setup(saved);
    const controller = new AbortController();
    controller.abort();
    const seedSource = countingSeeds();

    const request = create(
      dependencies({ seedSource, selection: { candidates: 1 } }),
      controller.signal,
    );

    await expect(request).rejects.toBeInstanceOf(GenerationCancelledError);
    expect(seedSource).not.toHaveBeenCalled();
    expect(games.saveCount).toBe(0);
    expect(games.saved).toBe(saved);
  });

  it('saves nothing when cancelled just before saving', async () => {
    const saved = freshSave(7, 'hard');
    const { games, dependencies } = setup(saved);
    const controller = new AbortController();
    const seedSource = jest.fn(() => {
      controller.abort();
      return 1;
    });

    const request = create(
      dependencies({ seedSource, selection: { candidates: 1 } }),
      controller.signal,
    );

    await expect(request).rejects.toBeInstanceOf(GenerationCancelledError);
    expect(games.saveCount).toBe(0);
    expect(games.saved).toBe(saved);
  });

  it('holds no game for a cancelled request', async () => {
    const { dependencies } = setup(freshSave(7, 'hard'));
    const controller = new AbortController();
    const hold = jest.fn();
    const seedSource = jest.fn(() => {
      controller.abort();
      return 1;
    });

    const request = create(
      {
        ...dependencies({ seedSource, selection: { candidates: 1 } }),
        newGames: { hold, take: () => null },
      },
      controller.signal,
    );

    await expect(request).rejects.toBeInstanceOf(GenerationCancelledError);
    expect(hold).not.toHaveBeenCalled();
  });
});
