import type { PlayerSettings } from '../player-settings/player-settings';

/**
 * Keeps the player settings in their own entry (`docs/level-format.md` §10). `load` returns
 * `null` when no entry is stored.
 */
export interface PlayerSettingsRepository {
  load(): Promise<PlayerSettings | null>;
  save(settings: PlayerSettings): Promise<void>;
}
