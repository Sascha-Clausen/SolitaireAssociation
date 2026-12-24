import {
  DEFAULT_PLAYER_SETTINGS,
  withLanguage,
} from '@/application/player-settings/player-settings';
import type { ReactNode } from 'react';
import type { GameSession } from '@/application/game-session';
import type { GameSave } from '@/application/ports/game-repository';
import type { UndoMode } from '@/application/undo-mode';
import { CUSTOM_TIME_LIMIT_MS } from '@/domain/generation/selection-config';
import type { AppServices } from '@/application/app-services';
import { StringsProvider } from '@/presentation/i18n/strings-context';
import { NewGameProvider } from '@/presentation/new-game/new-game-context';
import { ServicesProvider } from '@/presentation/services-context';
import type { Language } from '@/domain/generation/word-bank';
import type { CustomSettings } from '@/domain/generation/custom-settings';
import { generatedLevelId } from '@/domain/generation/generated-level-id';
import type { GameAction } from '@/domain/models/game-action';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { validateGameState } from '@/domain/services/game-state-validator';
import { validateLevelDefinition } from '@/domain/services/level-validator';
import {
  CUSTOM_SETTINGS_VERSION,
  GAME_SAVE_VERSION,
  STORAGE_KEYS,
} from '@/infrastructure/repositories/save-envelope';
import { createAppServices } from '@/infrastructure/services/composition-root';
import {
  FakeGenerationClock,
  InMemoryWordBankRepository,
} from '@tests/support/fakes/in-memory-repositories';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';
import { StoredEntry } from '@tests/support/fakes/stored-entry';
import { savedGame } from '@tests/support/fixtures/generation';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';

/** Records every dispatched action. */
export function createDispatchSpy() {
  const dispatched: GameAction[] = [];

  const wrapSession = (session: GameSession): GameSession => ({
    ...session,
    dispatch: (action) => {
      dispatched.push(action);
      return session.dispatch(action);
    },
  });

  return { dispatched, wrapSession };
}

/**
 * UI tests run in English with Drag help on. Setting the store applies at once, before any saved
 * settings load.
 */
export function withTestPlayerSettings<T extends Pick<AppServices, 'playerSettings'>>(
  services: T,
): T {
  void services.playerSettings.set({
    ...DEFAULT_PLAYER_SETTINGS,
    dragHelpEnabled: true,
    language: 'en',
    wordBank: 'english',
  });
  return services;
}

/**
 * UI tests read English by default (`makeServices` sets it); a German test opts in here. The
 * language switch applies at once, as in the Settings screen, and moves the word bank with it.
 */
export function withUiLanguage<T extends Pick<AppServices, 'playerSettings'>>(
  services: T,
  language: Language,
): T {
  void services.playerSettings.set(withLanguage(services.playerSettings.get(), language));
  return services;
}

/** The services plus the storage behind them, for tests that seed or inspect what is saved. */
export type TestServices = ReturnType<typeof makeServices>;

/** The checks `AsyncStorageGameRepository` makes on load. */
function assertLoadable({ level, generation, state }: GameSave): void {
  if (level.id !== generatedLevelId(generation.difficulty, generation.seed)) {
    throw new Error(`The save of "${level.id}" does not match its generation metadata.`);
  }
  const checkedLevel = validateLevelDefinition(level);
  const checkedState = validateGameState(state, level);
  const issues = [
    ...(checkedLevel.ok ? [] : checkedLevel.issues),
    ...(checkedState.ok ? [] : checkedState.issues),
  ];
  if (issues.length > 0) {
    throw new Error(`The app would discard this save: ${JSON.stringify(issues)}`);
  }
}

/**
 * The real services (`createAppServices`) on a `MemoryStorage`. Every game starts from a save, so
 * the first of `levels` is seeded as a fresh Custom game unless `saved` is given. No levels and no
 * save means no game, as on a first launch. A save the app would discard throws.
 */
export function makeServices(
  levels: readonly LevelDefinition[],
  saved: GameSave | null = null,
  wrapSession: (session: GameSession) => GameSession = (session) => session,
  undoMode?: UndoMode,
) {
  const [firstLevel] = levels;
  const seed = saved ?? (firstLevel === undefined ? null : savedGame(firstLevel));
  const storage = new MemoryStorage();
  const game = new StoredEntry<GameSave>(
    storage,
    STORAGE_KEYS.game,
    GAME_SAVE_VERSION,
    assertLoadable,
  );
  const customSettings = new StoredEntry<CustomSettings>(
    storage,
    STORAGE_KEYS.customSettings,
    CUSTOM_SETTINGS_VERSION,
  );
  if (seed !== null) {
    game.saved = seed;
  }
  const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);
  const services = createAppServices({
    storage,
    seedSource: () => 1,
    // Each yield moves the clock past the limit, so a Custom search that finds no level times out.
    clock: new FakeGenerationClock(CUSTOM_TIME_LIMIT_MS),
    wordBanks: {
      english: wordBank,
      'english-large': wordBank,
      'english-huge': wordBank,
      german: wordBank,
      'german-large': wordBank,
      'german-huge': wordBank,
    },
    options: undoMode === undefined ? {} : { undoMode },
  });
  withTestPlayerSettings(services);

  return {
    ...services,
    createSession: () => wrapSession(services.createSession()),
    storage,
    stored: { game, customSettings },
  };
}

export function makeWrapper(services: AppServices) {
  return function Wrapper({ children }: { readonly children: ReactNode }) {
    return (
      <ServicesProvider services={services}>
        <StringsProvider>
          <NewGameProvider>{children}</NewGameProvider>
        </StringsProvider>
      </ServicesProvider>
    );
  };
}
