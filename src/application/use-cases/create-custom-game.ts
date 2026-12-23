import { customConfig, type CustomSettings } from '../../domain/generation/custom-settings';
import {
  CustomGenerationTimedOutError,
  NewGameCancelledError,
  type CustomCheck,
  type MostMissedCheck,
} from '../errors';
import type { SessionLogger } from '../game-session-types';
import { saveGame } from '../persistence';
import type { CustomSettingsRepository } from '../ports/custom-settings-repository';
import type { GameRepository } from '../ports/game-repository';
import type { GenerationClock } from '../ports/generation-clock';
import type { SeedSource } from '../ports/seed-source';
import type { WordBankRepository } from '../ports/word-bank-repository';
import { freshGeneratedGame } from './create-generated-game';
import { saveCustomSettings } from './save-custom-settings';
import { loadAvoidCategories, searchCandidates } from './search-candidates';
import type { SearchControl } from './search-control';
import { bestCandidate, type SelectionSettings } from './select-level';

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
  'locks',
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
 * Saves the settings, then makes Custom levels from them and saves the most interesting as the
 * active game, with the previous game's categories left out where the bank allows. A failed write
 * is logged, not fatal. A search that makes no level in time throws
 * `CustomGenerationTimedOutError` and leaves the game save alone, as does one cancelled through
 * `control`.
 */
export async function createCustomGame(
  dependencies: CreateCustomGameDependencies,
  settings: CustomSettings,
  control?: SearchControl,
): Promise<CreateCustomGameResult> {
  await saveCustomSettings(dependencies, settings);
  const avoid = await loadAvoidCategories(dependencies);
  const wordBank = await dependencies.wordBank.load();
  const timeLimitMs = dependencies.timeLimitMs ?? CUSTOM_TIME_LIMIT_MS;
  const tally = createAttemptTally();
  const candidates = await searchCandidates(dependencies, {
    mode: 'custom',
    wordBank,
    avoid,
    config: customConfig(settings),
    selection: dependencies.selection,
    timeLimitMs,
    onAttempt: (report) => tally.record(report.missed),
    onFailure: (reason) => {
      if (reason === 'NO_COMPATIBLE_CATEGORIES') {
        tally.record(['categories']);
      }
    },
    control,
  });
  if (candidates.length === 0) {
    throw new CustomGenerationTimedOutError(tally.attempts(), tally.mostMissed(), timeLimitMs);
  }
  const { seed, level } = bestCandidate(candidates, dependencies.selection);

  // No `await` between this check and the save.
  if (control?.isCancelled()) {
    throw new NewGameCancelledError();
  }
  control?.onSaving();
  await saveGame(
    dependencies.games,
    freshGeneratedGame(level, seed, 'custom'),
    dependencies.logger,
  );
  return { levelId: level.id };
}
