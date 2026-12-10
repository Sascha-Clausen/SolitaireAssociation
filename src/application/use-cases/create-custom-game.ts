import { customConfig, type CustomSettings } from '../../domain/generation/custom-settings';
import { generateLevel } from '../../domain/generation/generate-level';
import type { WordBank } from '../../domain/generation/word-bank';
import { CustomGenerationTimedOutError, type CustomCheck, type MostMissedCheck } from '../errors';
import type { PersistenceFailure, SessionLogger } from '../game-session-types';
import { reportPersistenceFailure, readSave, saveGame } from '../persistence';
import type { CustomSettingsRepository } from '../ports/custom-settings-repository';
import type { GameRepository } from '../ports/game-repository';
import type { GenerationClock } from '../ports/generation-clock';
import type { SeedSource } from '../ports/seed-source';
import type { WordBankRepository } from '../ports/word-bank-repository';
import { freshGeneratedGame } from './create-generated-game';
import {
  bestCandidate,
  candidateLimit,
  solveCandidate,
  type SelectionSettings,
  type SolvedCandidate,
} from './select-level';

export type CreateCustomGameDependencies = {
  readonly customSettings: CustomSettingsRepository;
  readonly games: GameRepository;
  readonly wordBank: WordBankRepository;
  readonly seedSource: SeedSource;
  readonly clock: GenerationClock;
  readonly logger?: SessionLogger;
  readonly selection?: SelectionSettings;
  /** How long the search may run; defaults to `CUSTOM_TIME_LIMIT_MS`. */
  readonly timeLimitMs?: number;
};

export type CreateCustomGameResult = {
  readonly levelId: string;
  readonly failures: readonly PersistenceFailure[];
};

/** The default for how long the Custom search may run: it keeps the best level found by then. */
export const CUSTOM_TIME_LIMIT_MS = 5000;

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
 * Draws seeds and solves each level they make, until `candidateLimit` levels are solved or
 * the time limit has passed since the search started, and returns the best. Yields to the
 * UI between seeds. Throws `CustomGenerationTimedOutError` only when no seed made a level in time.
 */
async function searchForLevel(
  dependencies: Pick<
    CreateCustomGameDependencies,
    'seedSource' | 'clock' | 'selection' | 'timeLimitMs'
  >,
  settings: CustomSettings,
  wordBank: WordBank,
  avoid: readonly string[],
): Promise<SolvedCandidate> {
  const config = customConfig(settings);
  const started = dependencies.clock.now();
  const timeLimit = dependencies.timeLimitMs ?? CUSTOM_TIME_LIMIT_MS;
  const timeIsUp = () => dependencies.clock.now() - started >= timeLimit;
  const limit = candidateLimit(dependencies.selection);
  const tally = createAttemptTally();
  const candidates: SolvedCandidate[] = [];
  for (;;) {
    const seed = dependencies.seedSource() >>> 0;
    const generated = generateLevel(seed, 'custom', wordBank, {
      avoid,
      config,
      onAttempt: (report) => tally.record(report.missed),
    });
    if (generated.ok) {
      candidates.push(
        solveCandidate(seed, generated.level, generated.solution, dependencies.selection, timeIsUp),
      );
    } else if (generated.reason === 'NO_COMPATIBLE_CATEGORIES') {
      tally.record(['categories']);
    }
    if (candidates.length >= limit || timeIsUp()) {
      break;
    }
    await dependencies.clock.yield();
  }

  if (candidates.length === 0) {
    throw new CustomGenerationTimedOutError(tally.attempts(), tally.mostMissed(), timeLimit);
  }
  return bestCandidate(candidates, dependencies.selection);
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
 * Saves the settings, then makes Custom levels from them and saves the most interesting as the
 * active game, with the previous game's categories left out where the bank allows. A failed write
 * is listed, not fatal. A search that makes no level in time throws
 * `CustomGenerationTimedOutError` and leaves the game save alone.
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
