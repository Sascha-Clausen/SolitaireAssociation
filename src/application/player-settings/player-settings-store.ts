import type { SessionLogger } from '../game-session-types';
import { createPersistedStore } from '../persisted-store';
import type { PlayerSettingsRepository } from '../ports/player-settings-repository';
import { DEFAULT_PLAYER_SETTINGS, type PlayerSettings } from './player-settings';

/**
 * The running app's player settings. Same semantics as the options store: `get()` is read when
 * needed, `set` applies at once and saves in order, and a late load never overwrites a set.
 */
export type PlayerSettingsStore = {
  readonly get: () => PlayerSettings;
  /** Calls the listener after every change; returns the unsubscribe function. */
  readonly subscribe: (listener: () => void) => () => void;
  /** Applies the settings at once, notifies, then saves. A failure is logged and kept in memory. */
  readonly set: (next: PlayerSettings) => Promise<void>;
  /** Reads the saved settings once. Later calls return the same promise. */
  readonly load: () => Promise<void>;
};

export type CreatePlayerSettingsStoreDependencies = {
  readonly repository: PlayerSettingsRepository;
  readonly logger?: SessionLogger;
};

export function createPlayerSettingsStore({
  repository,
  logger,
}: CreatePlayerSettingsStoreDependencies): PlayerSettingsStore {
  return createPersistedStore<PlayerSettings>({
    initial: DEFAULT_PLAYER_SETTINGS,
    repository,
    operations: { load: 'loadPlayerSettings', save: 'savePlayerSettings' },
    logger,
  });
}
