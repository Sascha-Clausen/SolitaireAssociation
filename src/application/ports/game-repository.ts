import type { GeneratedMode } from '../../domain/generation/generated-level-id';
import type { GameState } from '../../domain/models/game-state';
import type { LevelDefinition } from '../../domain/models/level-definition';

/** How a generated level was made. `difficulty` holds the mode: a difficulty, or `custom`. */
export type GenerationMetadata = {
  readonly seed: number;
  readonly difficulty: GeneratedMode;
  /** Diagnostic only: which generator made the level. No code compares it. */
  readonly generatorVersion: number;
};

/**
 * The single active game. It holds the full definition, so a game in progress survives an update
 * to the generator or the word bank.
 */
export type GameSave = {
  readonly level: LevelDefinition;
  readonly generation: GenerationMetadata;
  readonly state: GameState;
};

/** The parts of a save that stay the same while a game is played. */
export type ActiveGame = Pick<GameSave, 'level' | 'generation'>;

/**
 * Persists the single active game save.
 *
 * `load` returns only a validated save: a missing, corrupt, outdated, or inconsistent one reads
 * as `null`.
 *
 * Writes take effect in call order, so callers may start one without waiting for it. A save that
 * is still waiting may be replaced by a newer one. `load` waits for the writes before it.
 */
export interface GameRepository {
  load(): Promise<GameSave | null>;
  save(save: GameSave): Promise<void>;
}
