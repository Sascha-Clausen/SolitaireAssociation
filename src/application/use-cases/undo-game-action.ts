import type { GameState } from '../../domain/models/game-state';
import { resolveGameStatus } from '../../domain/rules/completion';
import type { GameSessionActionResult, SessionLogger } from '../game-session-types';
import { saveGame } from '../persistence';
import type { ActiveGame, GameRepository } from '../ports/game-repository';
import { popUndo, type UndoHistory } from '../undo-history';
import { canUndo, undoneMovesRemaining, type UndoMode } from '../undo-mode';

export type UndoGameActionDependencies = {
  readonly games: GameRepository;
  readonly logger?: SessionLogger;
};

export type UndoGameActionResult = {
  readonly result: GameSessionActionResult;
  readonly history: UndoHistory;
};

/**
 * Takes back the last card movement (`docs/game-rules.md` §10.6). The board comes from the newest
 * snapshot; the move counter is computed from the current one by the mode's budget rule, so
 * incorrect associations and grants made since the snapshot stay as they are. An unavailable undo
 * returns the current state and saves nothing. A failed save is reported and keeps the undo.
 */
export async function undoGameAction(
  dependencies: UndoGameActionDependencies,
  mode: UndoMode,
  { level, generation }: ActiveGame,
  current: GameState,
  history: UndoHistory,
): Promise<UndoGameActionResult> {
  const popped = popUndo(history);
  if (popped === null || !canUndo(mode, current, history.length)) {
    return { result: { state: current, outcome: null, rejection: null, failures: [] }, history };
  }

  const board = {
    ...popped.previous,
    movesRemaining: undoneMovesRemaining(mode, current.movesRemaining),
  };
  const state: GameState = { ...board, status: resolveGameStatus(board) };

  const saveFailure = await saveGame(
    dependencies.games,
    { level, generation, state },
    dependencies.logger,
  );

  return {
    result: { state, outcome: null, rejection: null, failures: saveFailure ? [saveFailure] : [] },
    history: popped.history,
  };
}
