import { createGameSession, type GameSession } from '@/application/game-session';
import type { SessionLogger } from '@/application/game-session-types';
import type { CustomSettingsRepository } from '@/application/ports/custom-settings-repository';
import type { GameRepository } from '@/application/ports/game-repository';
import type { GenerationClock } from '@/application/ports/generation-clock';
import type { LevelRepository } from '@/application/ports/level-repository';
import type { ProgressRepository } from '@/application/ports/progress-repository';
import type { SeedSource } from '@/application/ports/seed-source';
import type { WordBankRepository } from '@/application/ports/word-bank-repository';
import type { UndoMode } from '@/application/undo-mode';
import {
  createCustomGame,
  type CreateCustomGameResult,
} from '@/application/use-cases/create-custom-game';
import {
  createGeneratedGame,
  type CreateGeneratedGameResult,
} from '@/application/use-cases/create-generated-game';
import {
  loadCustomSettings,
  type LoadCustomSettingsResult,
} from '@/application/use-cases/load-custom-settings';
import type { CustomSettings } from '@/domain/generation/custom-settings';
import type { Difficulty } from '@/domain/generation/difficulty-config';
import { systemGenerationClock } from '../clock/system-generation-clock';
import { AsyncStorageCustomSettingsRepository } from '../repositories/async-storage-custom-settings-repository';
import { AsyncStorageGameRepository } from '../repositories/async-storage-game-repository';
import { AsyncStorageProgressRepository } from '../repositories/async-storage-progress-repository';
import { JsonLevelRepository } from '../repositories/json-level-repository';
import { JsonWordBankRepository } from '../repositories/json-word-bank-repository';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { asyncStorageAdapter } from '../storage/key-value-storage';

export type AppServices = {
  readonly levels: LevelRepository;
  readonly games: GameRepository;
  readonly progress: ProgressRepository;
  readonly customSettings: CustomSettingsRepository;
  readonly wordBank: WordBankRepository;
  readonly seedSource: SeedSource;
  readonly clock: GenerationClock;
  readonly createSession: () => GameSession;
  readonly createGeneratedGame: (difficulty: Difficulty) => Promise<CreateGeneratedGameResult>;
  readonly loadCustomSettings: () => Promise<LoadCustomSettingsResult>;
  readonly createCustomGame: (settings: CustomSettings) => Promise<CreateCustomGameResult>;
};

/**
 * The undo budget rule (`docs/game-rules.md` §10.6). Flip this one line to switch the app
 * between `charge` (the undone move stays spent) and `refund` (the undone move comes back).
 */
export const UNDO_MODE: UndoMode = 'charge';

export type CreateAppServicesOptions = {
  readonly storage?: KeyValueStorage;
  readonly logger?: SessionLogger;
  readonly seedSource?: SeedSource;
  /** Overrides `UNDO_MODE`, for tests. */
  readonly undoMode?: UndoMode;
};

const consoleLogger: SessionLogger = {
  warn: (message, error) => {
    console.warn(message, error);
  },
};

const randomSeed: SeedSource = () => Math.floor(Math.random() * 2 ** 32);

/**
 * The composition root. It is the only place that wires concrete repositories to the
 * application service, so the rest of the app depends on ports and use cases.
 */
export function createAppServices(options: CreateAppServicesOptions = {}): AppServices {
  const storage = options.storage ?? asyncStorageAdapter;
  const logger = options.logger ?? consoleLogger;
  const levels = new JsonLevelRepository();
  const games = new AsyncStorageGameRepository(storage, logger);
  const progress = new AsyncStorageProgressRepository(storage);
  const wordBank = new JsonWordBankRepository();
  const seedSource = options.seedSource ?? randomSeed;
  const customSettings = new AsyncStorageCustomSettingsRepository(storage);
  const clock = systemGenerationClock;
  const undoMode = options.undoMode ?? UNDO_MODE;

  return {
    levels,
    games,
    progress,
    customSettings,
    wordBank,
    seedSource,
    clock,
    createSession: () => createGameSession({ levels, games, progress, wordBank, logger, undoMode }),
    createGeneratedGame: (difficulty) =>
      createGeneratedGame({ games, wordBank, seedSource, clock, logger }, difficulty),
    loadCustomSettings: () => loadCustomSettings({ customSettings, logger }),
    createCustomGame: (settings) =>
      createCustomGame({ customSettings, games, wordBank, seedSource, clock, logger }, settings),
  };
}
