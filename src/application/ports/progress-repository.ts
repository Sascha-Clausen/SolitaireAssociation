/**
 * Completed-level progress. It is stored separately from the active game save so a corrupted
 * save cannot erase which levels the player has already beaten.
 */
export type PlayerProgress = {
  readonly completedLevelIds: readonly string[];
};

export const EMPTY_PLAYER_PROGRESS: PlayerProgress = {
  completedLevelIds: [],
};

export interface ProgressRepository {
  load(): Promise<PlayerProgress>;
  save(progress: PlayerProgress): Promise<void>;
}
