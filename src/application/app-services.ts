import type { CustomSettings } from '../domain/generation/custom-settings';
import type { Difficulty } from '../domain/generation/difficulty-config';
import type { GameSession } from './game-session';
import type { OptionsStore } from './options/options-store';
import type { PlayerSettingsStore } from './player-settings/player-settings-store';
import type { GameSave } from './ports/game-repository';
import type { CreateCustomGameResult } from './use-cases/create-custom-game';
import type { CreateGeneratedGameResult } from './use-cases/create-generated-game';

/**
 * Everything the presentation layer may call: use-case operations and the option stores.
 * It holds no repository (`docs/adr/0018-presentation-reaches-the-application-through-app-services.md`).
 */
export type AppServices = {
  /** The advanced settings (`docs/game-rules.md` §12.4), read when each request starts. */
  readonly options: OptionsStore;
  /** The player settings (the Sound switch). Saved in every build (`docs/level-format.md` §8). */
  readonly playerSettings: PlayerSettingsStore;
  readonly createSession: () => GameSession;
  /** The session of the Throw lab's practice table, which never saves. */
  readonly createPracticeSession: () => GameSession;
  /** The active game save, or null when none is saved or the read failed. */
  readonly loadActiveSave: () => Promise<GameSave | null>;
  /** An aborted `signal` ends the search with `GenerationCancelledError` and no game save. */
  readonly createGeneratedGame: (
    difficulty: Difficulty,
    signal?: AbortSignal,
  ) => Promise<CreateGeneratedGameResult>;
  readonly loadCustomSettings: () => Promise<CustomSettings>;
  /** Saves the Custom settings; a failed write is logged, never thrown. */
  readonly saveCustomSettings: (settings: CustomSettings) => Promise<void>;
  /** Cancels like `createGeneratedGame`; the settings are saved all the same. */
  readonly createCustomGame: (
    settings: CustomSettings,
    signal?: AbortSignal,
  ) => Promise<CreateCustomGameResult>;
};
