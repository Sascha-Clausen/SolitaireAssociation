import type { LevelSelectData, LevelSelectEntry } from '@/application/use-cases/load-level-select';

export type LevelSelectViewModel = {
  readonly items: readonly LevelSelectEntry[];
  readonly continueItem: LevelSelectEntry | null;
  readonly completedCount: number;
  readonly totalCount: number;
  readonly allComplete: boolean;
};

/**
 * Projects the level-select data into display-friendly items. The screen only renders this
 * model; it does not reach into repositories.
 */
export function selectLevelSelectViewModel(data: LevelSelectData): LevelSelectViewModel {
  return {
    items: data.levels,
    continueItem: data.levels.find((level) => level.id === data.continueLevelId) ?? null,
    completedCount: data.completedCount,
    totalCount: data.totalCount,
    allComplete: data.totalCount > 0 && data.completedCount === data.totalCount,
  };
}
