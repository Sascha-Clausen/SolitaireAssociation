import type { AppServices } from '@/application/app-services';
import { createGameSession } from '@/application/game-session';
import type { SessionLogger } from '@/application/game-session-types';
import { createNewGameHolder } from '@/application/new-game-holder';
import { createPracticeSession } from '@/application/practice/practice-session';
import type { CustomSettingsRepository } from '@/application/ports/custom-settings-repository';
import type { GameRepository } from '@/application/ports/game-repository';
import type { GenerationClock } from '@/application/ports/generation-clock';
import type { SeedSource } from '@/application/ports/seed-source';
import type { WordBankRepository } from '@/application/ports/word-bank-repository';
import type { StoredOptions } from '@/application/options/stored-options';
import { createOptionsStore } from '@/application/options/options-store';
import type { WordBankId } from '@/application/player-settings/word-banks';
import { createPlayerSettingsStore } from '@/application/player-settings/player-settings-store';
import { createCustomGame } from '@/application/use-cases/create-custom-game';
import { createGeneratedGame } from '@/application/use-cases/create-generated-game';
import { loadCustomSettings } from '@/application/use-cases/load-custom-settings';
import { saveCustomSettings } from '@/application/use-cases/save-custom-settings';
import { readSave } from '@/application/persistence';
import type { SelectionSettings } from '@/application/use-cases/select-level';
import { systemGenerationClock } from '../clock/system-generation-clock';
import { AsyncStorageCustomSettingsRepository } from '../repositories/async-storage-custom-settings-repository';
import { AsyncStorageGameRepository } from '../repositories/async-storage-game-repository';
import { AsyncStoragePlayerSettingsRepository } from '../repositories/async-storage-player-settings-repository';
import { AsyncStorageOptionsRepository } from '../repositories/async-storage-options-repository';
import { JsonWordBankRepository } from '../repositories/json-word-bank-repository';
import type { KeyValueStorage } from '../storage/key-value-storage';
import { asyncStorageAdapter } from '../storage/key-value-storage';
import englishWordBank from '../data/word-bank.json';
import englishHugeWordBank from '../data/word-bank-huge.json';
import englishLargeWordBank from '../data/word-bank-large.json';
import germanWordBank from '../data/word-bank-de.json';
import germanHugeWordBank from '../data/word-bank-de-huge.json';
import germanLargeWordBank from '../data/word-bank-de-large.json';
import germanWordRatings from '../data/word-ratings-de.json';
import englishWordRatings from '../data/word-ratings-en.json';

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
  readonly options?: Partial<StoredOptions>;
  /** The clock of the level search; the system clock when omitted. */
  readonly clock?: GenerationClock;
  /** Replaces the bundled word banks, for tests. */
  readonly wordBanks?: Readonly<Record<WordBankId, WordBankRepository>>;
};

export const consoleLogger: SessionLogger = {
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
  // Shared by the create use cases and every session, so a new game opens from memory.
  const newGames = createNewGameHolder();
  // One repository per bank in the catalog (`WORD_BANKS`); the file names its own language.
  const wordBanks: Readonly<Record<WordBankId, WordBankRepository>> = options.wordBanks ?? {
    german: new JsonWordBankRepository(germanWordBank, germanWordRatings),
    'german-large': new JsonWordBankRepository(germanLargeWordBank, germanWordRatings),
    'german-huge': new JsonWordBankRepository(germanHugeWordBank, germanWordRatings),
    english: new JsonWordBankRepository(englishWordBank, englishWordRatings),
    'english-large': new JsonWordBankRepository(englishLargeWordBank, englishWordRatings),
    'english-huge': new JsonWordBankRepository(englishHugeWordBank, englishWordRatings),
  };
  const seedSource = options.seedSource ?? randomSeed;
  const customSettings = new AsyncStorageCustomSettingsRepository(storage);
  const clock = options.clock ?? systemGenerationClock;
  const appOptions = createOptionsStore({
    repository: new AsyncStorageOptionsRepository(storage),
    logger,
    initial: options.options,
  });
  // Start reading the saved options now, so drag and undo see them before the first request.
  void appOptions.load();
  const playerSettings = createPlayerSettingsStore({
    repository: new AsyncStoragePlayerSettingsRepository(storage),
    logger,
  });
  // Read now too, so the first screen already follows them.
  void playerSettings.load();

  /** The bank the Word bank player setting names, read at each load (`docs/game-rules.md` §12.4). */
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
      unsolvedRank: current.unsolvedRanking === 'preset' ? undefined : current.unsolvedRanking,
    };
    return { selection, current };
  };

  return {
    games,
    customSettings,
    wordBank,
    seedSource,
    clock,
    options: appOptions,
    playerSettings,
    createSession: () =>
      createGameSession({
        games,
        wordBank,
        logger,
        newGames,
        getAssociationCost: () => appOptions.get().associationCost,
        getUndoMode: () => appOptions.get().undoMode,
        getUndoDepth: () => appOptions.get().undoDepth,
      }),
    createPracticeSession: () =>
      createPracticeSession({ getLanguage: () => playerSettings.get().language }),
    loadActiveSave: () => readSave({ games, logger }),
    createGeneratedGame: async (difficulty, signal) => {
      const { selection, current } = await requestOptions();
      return createGeneratedGame(
        {
          games,
          wordBank,
          seedSource,
          clock,
          logger,
          newGames,
          selection,
          timeLimitMs: current.quickPlayTimeLimitMs,
          seedsPerRequest: current.seedsPerRequest,
        },
        difficulty,
        signal,
      );
    },
    loadCustomSettings: () => loadCustomSettings({ customSettings, logger }),
    saveCustomSettings: (settings) => saveCustomSettings({ customSettings, logger }, settings),
    createCustomGame: async (settings, signal) => {
      const { selection, current } = await requestOptions();
      return createCustomGame(
        {
          customSettings,
          games,
          wordBank,
          seedSource,
          clock,
          logger,
          newGames,
          selection,
          timeLimitMs: current.customTimeLimitMs,
        },
        settings,
        signal,
      );
    },
  };
}
