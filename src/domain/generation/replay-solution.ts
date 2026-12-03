import type { ActionRejectionCode, GameAction } from '../models/game-action';
import type { GameState } from '../models/game-state';
import type { LevelDefinition } from '../models/level-definition';
import { initializeGameState } from '../services/game-initializer';
import { gameReducer } from '../services/game-reducer';
import { validateGameAction } from '../services/move-validator';
import { GAME_STATUS } from '../value-objects/game-status';

export type ReplayResult =
  | { readonly ok: true; readonly state: GameState; readonly movesUsed: number }
  | {
      readonly ok: false;
      readonly reason: 'ACTION_REJECTED';
      readonly actionIndex: number;
      readonly rejectionCode: ActionRejectionCode;
    }
  | { readonly ok: false; readonly reason: 'GRANT_MOVES_NOT_ALLOWED'; readonly actionIndex: number }
  | { readonly ok: false; readonly reason: 'NOT_COMPLETED' };

/**
 * Plays a solution from the level's initial state through the engine. It passes when every
 * action validates and the level ends `LEVEL_COMPLETED`. The engine rejects any action past the
 * move budget, so a passing solution always has `movesUsed <= level.moves`.
 */
export function replaySolution(
  level: LevelDefinition,
  solution: readonly GameAction[],
): ReplayResult {
  let state = initializeGameState(level);

  for (const [actionIndex, action] of solution.entries()) {
    if (action.type === 'GRANT_MOVES') {
      return { ok: false, reason: 'GRANT_MOVES_NOT_ALLOWED', actionIndex };
    }

    const validated = validateGameAction(state, action);
    if (!validated.ok) {
      return {
        ok: false,
        reason: 'ACTION_REJECTED',
        actionIndex,
        rejectionCode: validated.rejection.code,
      };
    }

    state = gameReducer(state, validated.action).state;
  }

  if (state.status !== GAME_STATUS.LEVEL_COMPLETED) {
    return { ok: false, reason: 'NOT_COMPLETED' };
  }

  return { ok: true, state, movesUsed: level.moves - state.movesRemaining };
}
