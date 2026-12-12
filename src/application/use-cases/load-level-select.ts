import type { SessionLogger } from '../game-session-types';
import { readSave, reportPersistenceFailure } from '../persistence';
import type { GameRepository } from '../ports/game-repository';
import type { LevelRepository, LevelSummary } from '../ports/level-repository';
import type { ProgressRepository } from '../ports/progress-repository';

export type LevelSelectEntry = LevelSummary & {
  readonly completed: boolean;
};

export type LevelSelectData = {
  readonly levels: readonly LevelSelectEntry[];
  readonly completedLevelIds: readonly string[];
  readonly totalCount: number;
  readonly completedCount: number;
  readonly continueLevelId: string | null;
  readonly continueLevelName: string | null;
};

export type LoadLevelSelectDependencies = {
  readonly levels: LevelRepository;
  readonly games: GameRepository;
  readonly progress: ProgressRepository;
  readonly logger?: SessionLogger;
};

/**
 * Gathers everything the level-select screen needs in one place.
 *
 * Storage reads are best-effort: a missing or failing save or progress document must never stop
 * the player from opening a level. The repository implementations already turn corrupt data into
 * absent data, so a thrown error here means the storage itself is unavailable; it is logged and
 * treated as absent.
 */
export async function loadLevelSelect(
  dependencies: LoadLevelSelectDependencies,
): Promise<LevelSelectData> {
  const [summaries, progress, saved] = await Promise.all([
    dependencies.levels.list(),
    dependencies.progress.load().catch((error: unknown) => {
      reportPersistenceFailure(dependencies.logger, 'loadProgress', error);
      return { completedLevelIds: [] as readonly string[] };
    }),
    readSave({ games: dependencies.games, logger: dependencies.logger }),
  ]);

  const completedLevelIds = progress.completedLevelIds;
  const completed = new Set(completedLevelIds);

  const levels: LevelSelectEntry[] = summaries.map((summary) => ({
    ...summary,
    completed: completed.has(summary.id),
  }));

  const savedLevelId = saved?.level.id;
  const continueLevel = levels.find(
    (level) => level.id === savedLevelId && !level.completed && level.id !== undefined,
  );

  return {
    levels,
    completedLevelIds,
    totalCount: levels.length,
    completedCount: levels.filter((level) => level.completed).length,
    continueLevelId: continueLevel ? continueLevel.id : null,
    continueLevelName: continueLevel ? continueLevel.name : null,
  };
}
