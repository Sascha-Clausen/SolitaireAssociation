import type { LevelDefinition } from '../../domain/models/level-definition';

/**
 * Display data for the level-select screen. The full definition is loaded only when a level is
 * opened, so the level list stays cheap.
 */
export type LevelSummary = {
  readonly id: string;
  readonly name: string;
  readonly categoryCount: number;
  readonly moves: number;
};

/**
 * Provides immutable level definitions. Implementations validate untrusted level data before
 * returning it; the application layer assumes a returned definition is already valid.
 */
export interface LevelRepository {
  list(): Promise<readonly LevelSummary[]>;
  load(levelId: string): Promise<LevelDefinition | null>;
}
