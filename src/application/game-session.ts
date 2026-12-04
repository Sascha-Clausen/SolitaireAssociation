import type { GameAction } from '../domain/models/game-action';
import type { GameState } from '../domain/models/game-state';
import type { LevelDefinition } from '../domain/models/level-definition';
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

export type GameSessionDependencies = {
  readonly levels: LevelRepository;
  readonly games: GameRepository;
  readonly progress: ProgressRepository;
  readonly wordBank: WordBankRepository;
  readonly logger?: SessionLogger;
};

/**
 * The single entry point for player actions.
 *
 * Presentation code reads state through `getState` and sends intents through `dispatch`,
 * `restart`, or `grantAdditionalMoves`. It never calls the domain reducer or repositories.
 */
export type GameSession = {
  load(levelId: string): Promise<GameSessionLoadResult>;
  getLevel(): LevelDefinition;
  getState(): GameState;
  dispatch(action: GameAction): Promise<GameSessionActionResult>;
  restart(): Promise<GameSessionActionResult>;
  grantAdditionalMoves(amount: number): Promise<GameSessionActionResult>;
  flush(): Promise<GameSessionActionResult>;
};

export function createGameSession(dependencies: GameSessionDependencies): GameSession {
  let game: ActiveGame | null = null;
  let state: GameState | null = null;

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
    return result;
  };

  const dispatch = async (action: GameAction): Promise<GameSessionActionResult> => {
    const result = await applyGameAction(dependencies, requireGame(), requireState(), action);
    state = result.state;
    return result;
  };

  const restart = async (): Promise<GameSessionActionResult> => {
    const result = await restartLevel(dependencies, requireGame());
    state = result.state;
    return result;
  };

  const grantMoves = async (amount: number): Promise<GameSessionActionResult> => {
    const result = await grantAdditionalMoves(dependencies, requireGame(), requireState(), amount);
    state = result.state;
    return result;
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
    flush,
  };
}
