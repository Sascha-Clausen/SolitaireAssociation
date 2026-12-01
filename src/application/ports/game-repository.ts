import type { GameState } from '../../domain/models/game-state';

/**
 * Persists the single active game save.
 *
 * `load` returns untrusted data because storage can contain a stale or corrupted save. The
 * application validates it against the level definition before restoring it.
 */
export interface GameRepository {
  load(): Promise<unknown | null>;
  save(state: GameState): Promise<void>;
  clear(): Promise<void>;
}
