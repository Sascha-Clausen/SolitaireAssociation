import type { Language } from '../../domain/generation/word-bank';
import type { GameState } from '../../domain/models/game-state';
import type { LevelDefinition } from '../../domain/models/level-definition';
import type { MoveRules } from '../../domain/models/move-rules';
import { initializeGameState } from '../../domain/services/game-initializer';
import { GameSessionNotLoadedError } from '../errors';
import type { GameSession } from '../game-session';
import type { GameSessionActionResult } from '../game-session-types';
import type { GameRepository, GenerationMetadata } from '../ports/game-repository';
import { applyGameAction } from '../use-cases/apply-game-action';
import { practiceLevel } from './practice-level';

export type PracticeSessionDependencies = {
  /** The language of the practice words, read at each load. */
  readonly getLanguage: () => Language;
};

/** Keeps nothing, so the player's saved game is never touched. */
const NO_GAMES: GameRepository = {
  load: async () => null,
  save: async () => undefined,
};

/** A wrong association costs nothing either. */
const FREE_MOVES: MoveRules = { incorrectAssociationCost: 0 };

/** `custom` offers no New level. */
const GENERATION: GenerationMetadata = { seed: 0, difficulty: 'custom', generatorVersion: 0 };

/**
 * The session of the Throw lab's practice table. It behaves like a `GameSession`, except that moves
 * cost nothing, there is no undo and nothing is saved.
 */
export function createPracticeSession({ getLanguage }: PracticeSessionDependencies): GameSession {
  let level: LevelDefinition | null = null;
  let state: GameState | null = null;

  const requireLevel = (): LevelDefinition => {
    if (level === null) {
      throw new GameSessionNotLoadedError();
    }
    return level;
  };

  const requireState = (): GameState => {
    if (state === null) {
      throw new GameSessionNotLoadedError();
    }
    return state;
  };

  const unchanged = (): GameSessionActionResult => ({
    state: requireState(),
    outcome: null,
    rejection: null,
  });

  return {
    load: async () => {
      level = practiceLevel(getLanguage());
      state = initializeGameState(level);
      return { level, generation: GENERATION, state, restored: false };
    },
    getLevel: requireLevel,
    getState: requireState,
    dispatch: (action) => {
      const current = requireLevel();
      const result = applyGameAction(
        { games: NO_GAMES },
        { level: current, generation: GENERATION },
        requireState(),
        action,
        FREE_MOVES,
      );
      state =
        result.outcome === null ? result.state : { ...result.state, movesRemaining: current.moves };
      return { ...result, state };
    },
    restart: () => {
      state = initializeGameState(requireLevel());
      return unchanged();
    },
    canUndo: () => false,
    undo: unchanged,
    grantAdditionalMoves: unchanged,
    flush: async () => unchanged(),
  };
}
