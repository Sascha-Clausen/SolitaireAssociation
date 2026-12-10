import type { GameAction } from '../domain/models/game-action';
import type { GameState } from '../domain/models/game-state';
import type { LevelDefinition } from '../domain/models/level-definition';
import { moveRulesFor, type AssociationCost } from './association-cost';
import { GameSessionNotLoadedError } from './errors';
import type {
  GameSessionActionResult,
  GameSessionLoadResult,
  SessionLogger,
} from './game-session-types';
import type { ActiveGame, GameRepository } from './ports/game-repository';
import type { LevelRepository } from './ports/level-repository';
import type { ProgressRepository } from './ports/progress-repository';
import type { WordBankRepository } from './ports/word-bank-repository';
import { applyGameAction } from './use-cases/apply-game-action';
import { flushGame } from './use-cases/flush-game';
import { grantAdditionalMoves } from './use-cases/grant-moves';
import { loadLevel } from './use-cases/load-level';
import { restartLevel } from './use-cases/restart-level';
import { undoGameAction } from './use-cases/undo-game-action';
import { isUndoable, MAX_UNDO_DEPTH, pushUndo, type UndoHistory } from './undo-history';
import { canUndo, type UndoMode } from './undo-mode';

export type GameSessionDependencies = {
  readonly levels: LevelRepository;
  readonly games: GameRepository;
  readonly progress: ProgressRepository;
  readonly wordBank: WordBankRepository;
  readonly logger?: SessionLogger;
  /** The Wrong association option (`docs/game-rules.md` §9), read at each action. Defaults to `charge`. */
  readonly getAssociationCost?: () => AssociationCost;
  /** The undo budget rule (`docs/game-rules.md` §10.6), read at each undo. Defaults to `charge`. */
  readonly getUndoMode?: () => UndoMode;
  /** The most snapshots kept, read at each push. Defaults to `MAX_UNDO_DEPTH`. */
  readonly getUndoDepth?: () => number;
};

/**
 * The single entry point for player actions.
 *
 * Presentation code reads state through `getState` and sends intents through `dispatch`,
 * `restart`, `grantAdditionalMoves` or `undo`. It never calls the domain reducer or repositories.
 *
 * The session keeps an in-memory undo history: a snapshot before each applied card movement.
 * Incorrect associations and grants add none; `load` and `restart` clear it.
 */
export type GameSession = {
  load(levelId: string): Promise<GameSessionLoadResult>;
  getLevel(): LevelDefinition;
  getState(): GameState;
  dispatch(action: GameAction): Promise<GameSessionActionResult>;
  restart(): Promise<GameSessionActionResult>;
  grantAdditionalMoves(amount: number): Promise<GameSessionActionResult>;
  canUndo(): boolean;
  undo(): Promise<GameSessionActionResult>;
  flush(): Promise<GameSessionActionResult>;
};

export function createGameSession(dependencies: GameSessionDependencies): GameSession {
  let game: ActiveGame | null = null;
  let state: GameState | null = null;
  let history: UndoHistory = [];
  const associationCost = (): AssociationCost => dependencies.getAssociationCost?.() ?? 'charge';
  const undoMode = (): UndoMode => dependencies.getUndoMode?.() ?? 'charge';
  const undoDepth = (): number => dependencies.getUndoDepth?.() ?? MAX_UNDO_DEPTH;

  const requireGame = (): ActiveGame => {
    if (game === null) {
      throw new GameSessionNotLoadedError();
    }
    return game;
  };

  const requireLevel = (): LevelDefinition => requireGame().level;

  const requireState = (): GameState => {
    if (state === null) {
      throw new GameSessionNotLoadedError();
    }
    return state;
  };

  const load = async (levelId: string): Promise<GameSessionLoadResult> => {
    const result = await loadLevel(dependencies, levelId);
    game = { level: result.level, generation: result.generation };
    state = result.state;
    history = [];
    return result;
  };

  const dispatch = async (action: GameAction): Promise<GameSessionActionResult> => {
    const previous = requireState();
    const result = await applyGameAction(
      dependencies,
      requireGame(),
      previous,
      action,
      moveRulesFor(associationCost()),
    );
    if (result.outcome !== null && isUndoable(action, result.outcome)) {
      history = pushUndo(history, previous, undoDepth());
    }
    state = result.state;
    return result;
  };

  const restart = async (): Promise<GameSessionActionResult> => {
    const result = await restartLevel(dependencies, requireGame());
    state = result.state;
    history = [];
    return result;
  };

  const grantMoves = async (amount: number): Promise<GameSessionActionResult> => {
    const result = await grantAdditionalMoves(dependencies, requireGame(), requireState(), amount);
    state = result.state;
    return result;
  };

  const undo = async (): Promise<GameSessionActionResult> => {
    const undone = await undoGameAction(
      dependencies,
      undoMode(),
      requireGame(),
      requireState(),
      history,
    );
    state = undone.result.state;
    history = undone.history;
    return undone.result;
  };

  // Flush only saves. It must not write its snapshot back, or an action applied while the
  // save is in flight would be silently reverted.
  const flush = async (): Promise<GameSessionActionResult> =>
    flushGame(dependencies, { ...requireGame(), state: requireState() });

  return {
    load,
    getLevel: requireLevel,
    getState: requireState,
    dispatch,
    restart,
    grantAdditionalMoves: grantMoves,
    canUndo: () => state !== null && canUndo(undoMode(), state, history.length),
    undo,
    flush,
  };
}
