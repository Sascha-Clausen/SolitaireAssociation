import type {
  GameSessionActionResult,
  PersistenceFailure,
  SessionLogger,
} from '../game-session-types';
import { saveGame } from '../persistence';
import type { GameRepository, GameSaveV2 } from '../ports/game-repository';

export type FlushGameDependencies = {
  readonly games: GameRepository;
  readonly logger?: SessionLogger;
};

/**
 * Saves the active game immediately. Used by the AppState background flush.
 */
export async function flushGame(
  dependencies: FlushGameDependencies,
  save: GameSaveV2,
): Promise<GameSessionActionResult> {
  const failure = await saveGame(dependencies.games, save, dependencies.logger);
  const failures: PersistenceFailure[] = failure ? [failure] : [];

  return { state: save.state, outcome: null, rejection: null, failures };
}
