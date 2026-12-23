import type { SessionLogger } from '../game-session-types';
import type { NewGameHolder } from '../new-game-holder';
import { saveGame } from '../persistence';
import type { GameRepository, GameSaveV2 } from '../ports/game-repository';

export type StartNewGameDependencies = {
  readonly games: GameRepository;
  readonly logger?: SessionLogger;
  /** Hands the new game to the session that opens it. The app always passes one. */
  readonly newGames?: NewGameHolder;
};

/**
 * Makes `game` the active game: holds it for the session that opens its ID, and starts its save
 * without waiting for it. A failed save is logged.
 */
export function startNewGame(
  { games, logger, newGames }: StartNewGameDependencies,
  game: GameSaveV2,
): { readonly levelId: string } {
  newGames?.hold(game);
  void saveGame(games, game, logger);
  return { levelId: game.level.id };
}
