import type { GameState } from '../domain/models/game-state';
import type { PersistenceFailure, PersistenceOperation, SessionLogger } from './game-session-types';
import type { GameRepository } from './ports/game-repository';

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

/**
 * Saves the active game. A failed write never rolls back the in-memory state: the player can
 * keep playing and the failure is surfaced to the caller.
 */
export async function saveGameState(
  games: GameRepository,
  state: GameState,
  logger?: SessionLogger,
): Promise<PersistenceFailure | null> {
  try {
    await games.save(state);
    return null;
  } catch (error) {
    return reportPersistenceFailure(logger, 'saveGame', error);
  }
}
