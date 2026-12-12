import type { PersistenceOperation, SessionLogger } from './game-session-types';
import type { GameRepository, GameSaveV2 } from './ports/game-repository';

export function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}

/** Logs a storage failure that did not stop gameplay. Nothing is returned or thrown. */
export function reportPersistenceFailure(
  logger: SessionLogger | undefined,
  operation: PersistenceOperation,
  error: unknown,
): void {
  logger?.warn(`Failed to ${operation}.`, toError(error));
}

/** Reads the active game. A failed read is logged and counts as a missing save. */
export async function readSave(dependencies: {
  readonly games: GameRepository;
  readonly logger?: SessionLogger;
}): Promise<GameSaveV2 | null> {
  try {
    return await dependencies.games.load();
  } catch (error) {
    reportPersistenceFailure(dependencies.logger, 'loadGame', error);
    return null;
  }
}

/**
 * Saves the active game. A failed write never rolls back the in-memory state: the player can
 * keep playing and the failure is logged.
 */
export async function saveGame(
  games: GameRepository,
  save: GameSaveV2,
  logger?: SessionLogger,
): Promise<void> {
  try {
    await games.save(save);
  } catch (error) {
    reportPersistenceFailure(logger, 'saveGame', error);
  }
}
