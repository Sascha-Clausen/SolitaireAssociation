import type { ActionRejection, GameActionOutcome } from '../domain/models/game-action';
import type { GameState } from '../domain/models/game-state';
import type { LevelDefinition } from '../domain/models/level-definition';
import type { GenerationMetadata } from './ports/game-repository';

export type PersistenceOperation =
  | 'loadGame'
  | 'saveGame'
  | 'loadProgress'
  | 'saveProgress'
  | 'loadCustomSettings'
  | 'saveCustomSettings'
  | 'loadOptions'
  | 'saveOptions'
  | 'loadPlayerSettings'
  | 'savePlayerSettings';

/**
 * A storage failure that did not prevent gameplay from continuing. The UI can show a warning
 * while the session keeps the in-memory state.
 */
export type PersistenceFailure = {
  readonly operation: PersistenceOperation;
  readonly error: Error;
};

export type SessionLogger = {
  warn(message: string, error?: unknown): void;
};

export type GameSessionLoadResult = {
  readonly level: LevelDefinition;
  readonly generation: GenerationMetadata | null;
  readonly state: GameState;
  readonly restored: boolean;
  readonly failures: readonly PersistenceFailure[];
};

export type GameSessionActionResult = {
  readonly state: GameState;
  readonly outcome: GameActionOutcome | null;
  readonly rejection: ActionRejection | null;
  readonly failures: readonly PersistenceFailure[];
};
