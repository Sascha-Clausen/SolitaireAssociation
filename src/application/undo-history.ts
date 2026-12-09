import type { GameAction, GameActionOutcome } from '../domain/models/game-action';
import type { GameState } from '../domain/models/game-state';

/** The default for the most snapshots the session keeps; older ones are dropped. */
export const MAX_UNDO_DEPTH = 50;

/** Snapshots taken before each undoable action, oldest first. In memory only, never saved. */
export type UndoHistory = readonly GameState[];

/**
 * Only card movements are undoable (`docs/game-rules.md` §10.6). An incorrect association and a
 * grant add nothing, so an undo skips them.
 */
export function isUndoable(action: GameAction, outcome: GameActionOutcome): boolean {
  return action.type !== 'GRANT_MOVES' && outcome.kind !== 'INCORRECT_ASSOCIATION';
}

export function pushUndo(
  history: UndoHistory,
  state: GameState,
  depth: number = MAX_UNDO_DEPTH,
): UndoHistory {
  const next = [...history, state];
  return next.length > depth ? next.slice(next.length - depth) : next;
}

export function popUndo(
  history: UndoHistory,
): { readonly previous: GameState; readonly history: UndoHistory } | null {
  if (history.length === 0) {
    return null;
  }
  return { previous: history[history.length - 1], history: history.slice(0, -1) };
}
