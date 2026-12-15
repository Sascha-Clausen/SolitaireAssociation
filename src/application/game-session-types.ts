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
  | 'clearGame'
  | 'loadPlayerSettings'
  | 'savePlayerSettings';

export type SessionLogger = {
  warn(message: string, error?: unknown): void;
};

export type GameSessionLoadResult = {
  readonly level: LevelDefinition;
  readonly generation: GenerationMetadata | null;
  readonly state: GameState;
  readonly restored: boolean;
};

export type GameSessionActionResult = {
  readonly state: GameState;
  readonly outcome: GameActionOutcome | null;
  readonly rejection: ActionRejection | null;
};
