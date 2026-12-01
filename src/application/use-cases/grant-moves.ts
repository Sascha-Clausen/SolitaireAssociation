import type { GameState } from '../../domain/models/game-state';
import type { LevelDefinition } from '../../domain/models/level-definition';
import type { GameSessionActionResult } from '../game-session-types';
import { applyGameAction, type ApplyGameActionDependencies } from './apply-game-action';

export type GrantMovesDependencies = ApplyGameActionDependencies;

/**
 * Grants additional moves through the normal action pipeline so validation, status resolution,
 * and persistence stay identical to every other action. The MVP UI offers this only from the
 * out-of-moves overlay; a rewarded ad could later call the same use case.
 */
export function grantAdditionalMoves(
  dependencies: GrantMovesDependencies,
  level: LevelDefinition,
  state: GameState,
  amount: number,
): Promise<GameSessionActionResult> {
  return applyGameAction(dependencies, level, state, { type: 'GRANT_MOVES', amount });
}
