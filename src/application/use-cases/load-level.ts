import { generateLevel } from '../../domain/generation/generate-level';
import { parseGeneratedLevelId } from '../../domain/generation/generated-level-id';
import { LevelGenerationFailedError, LevelNotFoundError } from '../errors';
import type { GameSessionLoadResult, SessionLogger } from '../game-session-types';
import type { NewGameHolder } from '../new-game-holder';
import { readSave } from '../persistence';
import type { GameRepository } from '../ports/game-repository';
import type { WordBankRepository } from '../ports/word-bank-repository';
import { freshGeneratedGame } from './create-generated-game';

export type LoadLevelDependencies = {
  readonly games: GameRepository;
  readonly wordBank: WordBankRepository;
  readonly logger?: SessionLogger;
  /** The games just created. The app always passes one. */
  readonly newGames?: NewGameHolder;
};

/**
 * Makes a level again from the seed and difficulty in its ID: one seed, nothing avoided, as
 * `createGeneratedGame` first made it. A custom ID has no preset to rebuild from, so it is not found.
 */
async function rebuildGeneratedLevel(
  wordBank: WordBankRepository,
  levelId: string,
): Promise<GameSessionLoadResult> {
  const parsed = parseGeneratedLevelId(levelId);
  if (parsed === null) {
    throw new LevelNotFoundError(levelId);
  }

  const { seed, mode } = parsed;
  if (mode === 'custom') {
    // A custom level has no preset to rebuild from: its settings are kept only in its save.
    throw new LevelNotFoundError(levelId);
  }

  const generated = generateLevel(seed, mode, await wordBank.load());
  if (!generated.ok) {
    throw new LevelGenerationFailedError(mode, generated.reason);
  }

  return { ...freshGeneratedGame(generated.level, seed, mode), restored: false };
}

/**
 * Loads a generated level. A game just created comes from memory first, once. Otherwise it is
 * restored from the definition in its save, or else rebuilt from its ID and started fresh. A
 * storage read failure counts as a missing save and is logged.
 *
 * Throws `LevelNotFoundError` for a malformed ID, or a custom ID neither held nor saved, and
 * `LevelGenerationFailedError` when a rebuild makes no level.
 */
export async function loadLevel(
  dependencies: LoadLevelDependencies,
  levelId: string,
): Promise<GameSessionLoadResult> {
  const created = dependencies.newGames?.take(levelId) ?? null;
  if (created !== null) {
    return { ...created, restored: false };
  }

  const saved = await readSave(dependencies);
  if (saved?.level.id === levelId) {
    const { level, generation, state } = saved;
    return { level, generation, state, restored: true };
  }

  return rebuildGeneratedLevel(dependencies.wordBank, levelId);
}
