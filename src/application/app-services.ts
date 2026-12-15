import type { CustomSettings } from '../domain/generation/custom-settings';
import type { Difficulty } from '../domain/generation/difficulty-config';
import type { GameSession } from './game-session';
import type { OptionsStore } from './options/options-store';
import type { PlayerSettingsStore } from './player-settings/player-settings-store';
import type { GameSaveV2 } from './ports/game-repository';
import type { CreateCustomGameResult } from './use-cases/create-custom-game';
import type { CreateGeneratedGameResult } from './use-cases/create-generated-game';
import type { LevelSelectData } from './use-cases/load-level-select';

/**
 * Everything the presentation layer may call: use-case operations, the option stores and the
 * development-tools flag. It holds no repository (`docs/adr/0018-presentation-reaches-the-application-through-app-services.md`).
 */
export type AppServices = {
  /** True when the development tools are on (`docs/adr/0015-development-tools-in-preview-bundles.md`). */
  readonly devToolsEnabled: boolean;
  /** The development options (`docs/game-rules.md` §12.4), read when each request starts. */
  readonly options: OptionsStore;
  /** The player settings (the Sound switch). Saved in release builds too (`docs/level-format.md` §10). */
  readonly playerSettings: PlayerSettingsStore;
  readonly createSession: () => GameSession;
  /** The active game save, or null when none is saved or the read failed. */
  readonly loadActiveSave: () => Promise<GameSaveV2 | null>;
  /** Clears the saved game, so the start screen offers no Continue (`docs/game-rules.md` §12.4). */
  readonly cancelGame: () => Promise<void>;
  readonly createGeneratedGame: (difficulty: Difficulty) => Promise<CreateGeneratedGameResult>;
  readonly loadCustomSettings: () => Promise<CustomSettings>;
  readonly createCustomGame: (settings: CustomSettings) => Promise<CreateCustomGameResult>;
  readonly loadLevelSelect: () => Promise<LevelSelectData>;
  /** The id of the shipped level after `levelId`, or null when it is the last or unknown. */
  readonly findNextShippedLevelId: (levelId: string) => Promise<string | null>;
};
