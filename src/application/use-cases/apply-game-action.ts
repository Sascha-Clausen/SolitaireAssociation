import type { GameAction } from '../../domain/models/game-action';
import type { GameState } from '../../domain/models/game-state';
import { DEFAULT_MOVE_RULES, type MoveRules } from '../../domain/models/move-rules';
import { gameReducer } from '../../domain/services/game-reducer';
import { validateGameAction } from '../../domain/services/move-validator';
import type {
  GameSessionActionResult,
  PersistenceFailure,
  SessionLogger,
} from '../game-session-types';
import { reportPersistenceFailure, saveGame } from '../persistence';
import type { ActiveGame, GameRepository } from '../ports/game-repository';
import type { PlayerProgress, ProgressRepository } from '../ports/progress-repository';

export type ApplyGameActionDependencies = {
  readonly games: GameRepository;
  readonly progress: ProgressRepository;
  readonly logger?: SessionLogger;
};

async function persistLevelCompletion(
  dependencies: ApplyGameActionDependencies,
  levelId: string,
): Promise<readonly PersistenceFailure[]> {
  let progress: PlayerProgress;
  try {
    progress = await dependencies.progress.load();
  } catch (error) {
    return [reportPersistenceFailure(dependencies.logger, 'loadProgress', error)];
  }

  if (progress.completedLevelIds.includes(levelId)) {
    return [];
  }

  try {
    await dependencies.progress.save({
      ...progress,
      completedLevelIds: [...progress.completedLevelIds, levelId],
    });
    return [];
  } catch (error) {
    return [reportPersistenceFailure(dependencies.logger, 'saveProgress', error)];
  }
}

/**
 * Validates and applies one player action.
 *
 * Rejected actions are returned without saving. `rules` sets the move costs that can change at
 * run time (`docs/game-rules.md` §9). Applied actions are saved immediately, and a
 * level-completing action also records progress unless the level is generated. Storage failures
 * are returned in `failures` and never undo the applied state.
 */
export async function applyGameAction(
  dependencies: ApplyGameActionDependencies,
  { level, generation }: ActiveGame,
  state: GameState,
  action: GameAction,
  rules: MoveRules = DEFAULT_MOVE_RULES,
): Promise<GameSessionActionResult> {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    return {
      state,
      outcome: null,
      rejection: validation.rejection,
      failures: [],
    };
  }

  const { state: nextState, outcome } = gameReducer(state, validation.action, rules);
  const failures: PersistenceFailure[] = [];

  const saveFailure = await saveGame(
    dependencies.games,
    { level, generation, state: nextState },
    dependencies.logger,
  );
  if (saveFailure) {
    failures.push(saveFailure);
  }

  if (outcome.kind === 'CATEGORY_COMPLETED' && outcome.levelCompleted && generation === null) {
    failures.push(...(await persistLevelCompletion(dependencies, level.id)));
  }

  return {
    state: nextState,
    outcome,
    rejection: null,
    failures,
  };
}
