import type { GameState } from '../domain/models/game-state';
import { GAME_STATUS } from '../domain/value-objects/game-status';

/**
 * The undo budget rule (`docs/game-rules.md` §10.6): `charge` keeps the undone move spent,
 * `refund` gives it back. The session reads the mode from the options (`AppOptions.undoMode`).
 */
export type UndoMode = 'charge' | 'refund';

export const DEFAULT_UNDO_MODE: UndoMode = 'charge';

export function canUndo(mode: UndoMode, state: GameState, historyLength: number): boolean {
  if (historyLength === 0) {
    return false;
  }
  switch (state.status) {
    case GAME_STATUS.PLAYING:
      return true;
    case GAME_STATUS.OUT_OF_MOVES:
      return mode === 'refund';
    default:
      return false;
  }
}

export function undoneMovesRemaining(mode: UndoMode, currentMovesRemaining: number): number {
  return mode === 'refund' ? currentMovesRemaining + 1 : currentMovesRemaining;
}
