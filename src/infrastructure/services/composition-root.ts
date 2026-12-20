import type { AppServices } from '@/application/app-services';
import { createGameSession, type GameSession } from '@/application/game-session';
import type { SessionLogger } from '@/application/game-session-types';
import type { CustomSettingsRepository } from '@/application/ports/custom-settings-repository';
import type { GameRepository } from '@/application/ports/game-repository';
import type { GenerationClock } from '@/application/ports/generation-clock';
import type { SeedSource } from '@/application/ports/seed-source';
import type { WordBankRepository } from '@/application/ports/word-bank-repository';
import type { AppOptions } from '@/application/options/app-options';
import { createOptionsStore, type OptionsStore } from '@/application/options/options-store';
import type { WordBankId } from '@/application/player-settings/word-banks';
import {
  createPlayerSettingsStore,
  type PlayerSettingsStore,
} from '@/application/player-settings/player-settings-store';
import {
  createCustomGame,
  type CreateCustomGameResult,
} from '@/application/use-cases/create-custom-game';
import {
  createGeneratedGame,
  type CreateGeneratedGameResult,
} from '@/application/use-cases/create-generated-game';
import { loadCustomSettings } from '@/application/use-cases/load-custom-settings';
import { readSave, reportPersistenceFailure } from '@/application/persistence';
import type { SelectionSettings } from '@/application/use-cases/select-level';
import type { CustomSettings } from '@/domain/generation/custom-settings';
import type { Difficulty } from '@/domain/generation/difficulty-config';
import { systemGenerationClock } from '../clock/system-generation-clock';
import { AsyncStorageCustomSettingsRepository } from '../repositories/async-storage-custom-settings-repository';
import { AsyncStorageGameRepository } from '../repositories/async-storage-game-repository';
import { AsyncStoragePlayerSettingsRepository } from '../repositories/async-storage-player-settings-repository';
import { AsyncStorageOptionsRepository } from '../repositories/async-storage-options-repository';
import { JsonWordBankRepository } from '../repositories/json-word-bank-repository';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { asyncStorageAdapter } from '../storage/key-value-storage';
import englishWordBank from '../data/word-bank.json';
import germanWordBank from '../data/word-bank-de.json';
import { devToolsEnabled } from './dev-tools';

/**
 * The services plus the raw repositories they are built from. Only the composition shell and
 * infrastructure tests see this type; presentation takes `AppServices`.
 */
export type CompositionRoot = AppServices & {
  readonly games: GameRepository;
  readonly customSettings: CustomSettingsRepository;
  readonly wordBank: WordBankRepository;
  readonly seedSource: SeedSource;
  readonly clock: GenerationClock;
};

export type CreateAppServicesOptions = {
  readonly storage?: KeyValueStorage;
  readonly logger?: SessionLogger;
  readonly seedSource?: SeedSource;
  /** Starting options over the defaults, for tests. */
  readonly options?: Partial<AppOptions>;
  /**
   * Reads and saves the options in storage. Defaults to `devToolsEnabled()`: a build without
   * the development tools uses the defaults only (`docs/game-rules.md` §12.4).
   */
  readonly persistOptions?: boolean;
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
export function createAppServices(options: CreateAppServicesOptions = {}): CompositionRoot {
  const storage = options.storage ?? asyncStorageAdapter;
  const logger = options.logger ?? consoleLogger;
  const games = new AsyncStorageGameRepository(storage, logger);
  // One repository per bank in the catalog (`WORD_BANKS`); the file names its own language.
  const wordBanks: Readonly<Record<WordBankId, WordBankRepository>> = {
    german: new JsonWordBankRepository(germanWordBank),
    english: new JsonWordBankRepository(englishWordBank),
  };
  const seedSource = options.seedSource ?? randomSeed;
  const customSettings = new AsyncStorageCustomSettingsRepository(storage);
  const clock = systemGenerationClock;
  const persistOptions = options.persistOptions ?? devToolsEnabled();
  const appOptions = createOptionsStore({
    repository: persistOptions ? new AsyncStorageOptionsRepository(storage) : null,
    logger,
    initial: options.options,
  });
  // Start reading the saved options now, so drag and undo see them before the first request.
  void appOptions.load();
  const playerSettings = createPlayerSettingsStore({
    repository: new AsyncStoragePlayerSettingsRepository(storage),
    logger,
  });
  // Player settings are saved in every build, so they are read now in every build too.
  void playerSettings.load();

  /** The bank the Word bank player setting names, read at each load (`docs/game-rules.md` §12.7). */
  const wordBank: WordBankRepository = {
    load: async () => {
      // The saved setting is read first, so a cold start never loads the wrong bank.
      await playerSettings.load();
      return wordBanks[playerSettings.get().wordBank].load();
    },
  };

  /** Waits for the saved options once, then snapshots them for one generation request. */
  const requestOptions = async () => {
    await appOptions.load();
    const current = appOptions.get();
    const selection: SelectionSettings = {
      candidates: current.candidateLimit,
      branches: current.branchLimit,
      unsolvedRank: current.unsolvedRank,
    };
    return { selection, current };
  };

  return {
    games,
    customSettings,
    wordBank,
    seedSource,
    clock,
    devToolsEnabled: devToolsEnabled(),
    options: appOptions,
    playerSettings,
    createSession: () =>
      createGameSession({
        games,
        wordBank,
        logger,
        getAssociationCost: () => appOptions.get().associationCost,
        getUndoMode: () => appOptions.get().undoMode,
        getUndoDepth: () => appOptions.get().undoDepth,
      }),
    loadActiveSave: () => readSave({ games, logger }),
    cancelGame: async () => {
      try {
        await games.clear();
      } catch (error) {
        reportPersistenceFailure(logger, 'clearGame', error);
      }
    },
    createGeneratedGame: async (difficulty) => {
      const { selection, current } = await requestOptions();
      return createGeneratedGame(
        {
          games,
          wordBank,
          seedSource,
          clock,
          logger,
          selection,
          timeLimitMs: current.quickPlayTimeLimitMs,
          seedsPerRequest: current.seedsPerRequest,
        },
        difficulty,
      );
    },
    loadCustomSettings: () => loadCustomSettings({ customSettings, logger }),
    createCustomGame: async (settings) => {
      const { selection, current } = await requestOptions();
      return createCustomGame(
        {
          customSettings,
          games,
          wordBank,
          seedSource,
          clock,
          logger,
          selection,
          timeLimitMs: current.customTimeLimitMs,
        },
        settings,
      );
    },
  };
}
