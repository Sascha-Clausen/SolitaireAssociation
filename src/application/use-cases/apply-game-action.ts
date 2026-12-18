import type { GameAction } from '../../domain/models/game-action';
import type { GameState } from '../../domain/models/game-state';
import { DEFAULT_MOVE_RULES, type MoveRules } from '../../domain/models/move-rules';
import { gameReducer } from '../../domain/services/game-reducer';
import { validateGameAction } from '../../domain/services/move-validator';
import type { GameSessionActionResult, SessionLogger } from '../game-session-types';
import { saveGame } from '../persistence';
import type { ActiveGame, GameRepository } from '../ports/game-repository';

export type ApplyGameActionDependencies = {
  readonly games: GameRepository;
  readonly logger?: SessionLogger;
};

/**
 * Validates and applies one player action.
 *
 * Rejected actions are returned without saving. `rules` sets the move costs that can change at
 * run time (`docs/game-rules.md` §9). Applied actions are saved immediately. Storage failures are
 * logged and never undo the applied state.
 */
export async function applyGameAction(
  dependencies: ApplyGameActionDependencies,
  { level, generation }: ActiveGame,
  state: GameState,
  action: GameAction,
  rules: MoveRules = DEFAULT_MOVE_RULES,
): Promise<GameSessionActionResult> {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    return {
      state,
      outcome: null,
      rejection: validation.rejection,
    };
  }

  const { state: nextState, outcome } = gameReducer(state, validation.action, rules);

  await saveGame(dependencies.games, { level, generation, state: nextState }, dependencies.logger);

  return {
    state: nextState,
    outcome,
    rejection: null,
  };
}
