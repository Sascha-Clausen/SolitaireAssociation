import type { PersistenceFailure, PersistenceOperation, SessionLogger } from './game-session-types';
import type { GameRepository, GameSaveV2 } from './ports/game-repository';

export function toError(value: unknown): Error {
  return value instanceof Error ? value : new Error(String(value));
}

export function reportPersistenceFailure(
  logger: SessionLogger | undefined,
  operation: PersistenceOperation,
  error: unknown,
): PersistenceFailure {
  const failure: PersistenceFailure = { operation, error: toError(error) };
  logger?.warn(`Failed to ${operation}.`, failure.error);
  return failure;
}

export type SaveRead = {
  readonly saved: GameSaveV2 | null;
  readonly failures: readonly PersistenceFailure[];
};

/** Reads the active game. A failed read counts as a missing save and is surfaced to the caller. */
export async function readSave(dependencies: {
  readonly games: GameRepository;
  readonly logger?: SessionLogger;
}): Promise<SaveRead> {
  try {
    return { saved: await dependencies.games.load(), failures: [] };
  } catch (error) {
    return {
      saved: null,
      failures: [reportPersistenceFailure(dependencies.logger, 'loadGame', error)],
    };
  }
}

/**
 * Saves the active game. A failed write never rolls back the in-memory state: the player can
 * keep playing and the failure is surfaced to the caller.
 */
export async function saveGame(
  games: GameRepository,
  save: GameSaveV2,
  logger?: SessionLogger,
): Promise<PersistenceFailure | null> {
  try {
    await games.save(save);
    return null;
  } catch (error) {
    return reportPersistenceFailure(logger, 'saveGame', error);
  }
}
