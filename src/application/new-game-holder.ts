import type { GameSaveV2 } from './ports/game-repository';

/**
 * Keeps the newest created game in memory until a session opens it, so it opens as it was made even
 * when its first save failed. It never holds a game that has been played: `take` hands it out once.
 */
export type NewGameHolder = {
  hold(game: GameSaveV2): void;
  /** The held game when it has this level ID, else `null`. A game that is handed out is forgotten. */
  take(levelId: string): GameSaveV2 | null;
};

export function createNewGameHolder(): NewGameHolder {
  let held: GameSaveV2 | null = null;

  return {
    hold: (game) => {
      held = game;
    },
    take: (levelId) => {
      if (held?.level.id !== levelId) {
        return null;
      }
      const game = held;
      held = null;
      return game;
    },
  };
}
