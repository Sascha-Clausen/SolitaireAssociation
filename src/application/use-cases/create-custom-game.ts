import { customConfig, type CustomSettings } from '../../domain/generation/custom-settings';
import { generateLevel } from '../../domain/generation/generate-level';
import type { WordBank } from '../../domain/generation/word-bank';
import type { LevelDefinition } from '../../domain/models/level-definition';
import { CustomGenerationTimedOutError, type CustomCheck, type MostMissedCheck } from '../errors';
import type { PersistenceFailure, SessionLogger } from '../game-session-types';
import { reportPersistenceFailure, readSave, saveGame } from '../persistence';
import type { CustomSettingsRepository } from '../ports/custom-settings-repository';
import type { GameRepository } from '../ports/game-repository';
import type { GenerationClock } from '../ports/generation-clock';
import type { SeedSource } from '../ports/seed-source';
import type { WordBankRepository } from '../ports/word-bank-repository';
import { freshGeneratedGame } from './create-generated-game';

export type CreateCustomGameDependencies = {
  readonly customSettings: CustomSettingsRepository;
  readonly games: GameRepository;
  readonly wordBank: WordBankRepository;
  readonly seedSource: SeedSource;
  readonly clock: GenerationClock;
  readonly logger?: SessionLogger;
};

export type CreateCustomGameResult = {
  readonly levelId: string;
  readonly failures: readonly PersistenceFailure[];
};

/** How long the Custom search may run before it gives up. */
export const CUSTOM_TIME_LIMIT_MS = 1000;

type SeededLevel = { readonly seed: number; readonly level: LevelDefinition };

/** The order that breaks a tie between the most-missed checks. */
const CHECK_ORDER: readonly CustomCheck[] = [
  'categories',
  'columns',
  'layout',
  'drawPile',
  'recycles',
  'mixing',
  'extraMoves',
  'solutionLength',
];

/** Counts attempts, and for each check how many attempts missed it. */
function createAttemptTally() {
  let attempts = 0;
  const missed = new Map<CustomCheck, number>();

  return {
    attempts: () => attempts,
    record(checks: readonly CustomCheck[]): void {
      attempts += 1;
      for (const check of checks) {
        missed.set(check, (missed.get(check) ?? 0) + 1);
      }
    },
    mostMissed(): MostMissedCheck | null {
      let best: MostMissedCheck | null = null;
      for (const check of CHECK_ORDER) {
        const count = missed.get(check) ?? 0;
        if (count > 0 && (best === null || count > best.missed)) {
          best = { check, missed: count };
        }
      }
      return best;
    },
  };
}

/**
 * Draws seeds until one makes a level, yielding to the UI after each seed that makes none. Gives up
 * once `CUSTOM_TIME_LIMIT_MS` has passed since the search started.
 */
async function searchForLevel(
  dependencies: Pick<CreateCustomGameDependencies, 'seedSource' | 'clock'>,
  settings: CustomSettings,
  wordBank: WordBank,
  avoid: readonly string[],
): Promise<SeededLevel> {
  const config = customConfig(settings);
  const started = dependencies.clock.now();
  const tally = createAttemptTally();
  for (;;) {
    const seed = dependencies.seedSource() >>> 0;
    const generated = generateLevel(seed, 'custom', wordBank, {
      avoid,
      config,
      onAttempt: (report) => tally.record(report.missed),
    });
    if (generated.ok) {
      return { seed, level: generated.level };
    }
    if (generated.reason === 'NO_COMPATIBLE_CATEGORIES') {
      tally.record(['categories']);
    }
    if (dependencies.clock.now() - started >= CUSTOM_TIME_LIMIT_MS) {
      throw new CustomGenerationTimedOutError(tally.attempts(), tally.mostMissed());
    }
    await dependencies.clock.yield();
  }
}

/** Saves the settings, so a timed-out set is still on screen after a restart. */
async function saveSettings(
  dependencies: Pick<CreateCustomGameDependencies, 'customSettings' | 'logger'>,
  settings: CustomSettings,
): Promise<PersistenceFailure | null> {
  try {
    await dependencies.customSettings.save(settings);
    return null;
  } catch (error) {
    return reportPersistenceFailure(dependencies.logger, 'saveCustomSettings', error);
  }
}

/**
 * Saves the settings, then makes a Custom level from them and saves it as the active game, with the
 * previous game's categories left out where the bank allows. A failed write is listed, not fatal. A
 * search that runs out of time throws `CustomGenerationTimedOutError` and leaves the game save alone.
 */
export async function createCustomGame(
  dependencies: CreateCustomGameDependencies,
  settings: CustomSettings,
): Promise<CreateCustomGameResult> {
  const settingsFailure = await saveSettings(dependencies, settings);
  const { saved, failures: readFailures } = await readSave(dependencies);
  const avoid = saved?.level.categories.map((category) => category.id) ?? [];
  const wordBank = await dependencies.wordBank.load();
  const { seed, level } = await searchForLevel(dependencies, settings, wordBank, avoid);

  const saveFailure = await saveGame(
    dependencies.games,
    freshGeneratedGame(level, seed, 'custom'),
    dependencies.logger,
  );
  const failures = [settingsFailure, ...readFailures, saveFailure].filter(
    (failure): failure is PersistenceFailure => failure !== null,
  );
  return { levelId: level.id, failures };
}
