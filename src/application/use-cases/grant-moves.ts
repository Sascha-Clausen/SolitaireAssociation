import type { GameState } from '../../domain/models/game-state';
import type { GameSessionActionResult } from '../game-session-types';
import type { ActiveGame } from '../ports/game-repository';
import { applyGameAction, type ApplyGameActionDependencies } from './apply-game-action';

export type GrantMovesDependencies = ApplyGameActionDependencies;

/**
 * Grants additional moves through the normal action pipeline so validation, status resolution,
 * and persistence stay identical to every other action. The MVP UI offers this only from the
 * out-of-moves overlay; a rewarded ad could later call the same use case.
 */
export function grantAdditionalMoves(
  dependencies: GrantMovesDependencies,
  game: ActiveGame,
  state: GameState,
  amount: number,
): Promise<GameSessionActionResult> {
  return applyGameAction(dependencies, game, state, { type: 'GRANT_MOVES', amount });
}
