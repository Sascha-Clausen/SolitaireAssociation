import { createOptionsStore } from '@/application/options/options-store';
import {
  DEFAULT_PLAYER_SETTINGS,
  withLanguage,
} from '@/application/player-settings/player-settings';
import { createPlayerSettingsStore } from '@/application/player-settings/player-settings-store';
import type { ReactNode } from 'react';
import { createGameSession, type GameSession } from '@/application/game-session';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import type { UndoMode } from '@/application/undo-mode';
import { createCustomGame, CUSTOM_TIME_LIMIT_MS } from '@/application/use-cases/create-custom-game';
import { createGeneratedGame } from '@/application/use-cases/create-generated-game';
import type { SearchControl } from '@/application/use-cases/search-control';
import { readSave } from '@/application/persistence';
import { loadCustomSettings } from '@/application/use-cases/load-custom-settings';
import { saveCustomSettings } from '@/application/use-cases/save-custom-settings';
import type { AppServices } from '@/application/app-services';
import { StringsProvider } from '@/presentation/i18n/strings-context';
import { NewGameProvider } from '@/presentation/new-game/new-game-context';
import { ServicesProvider } from '@/presentation/services-context';
import type { Language } from '@/domain/generation/word-bank';
import type { CustomSettings } from '@/domain/generation/custom-settings';
import type { Difficulty } from '@/domain/generation/difficulty-config';
import type { GameAction } from '@/domain/models/game-action';
import type { LevelDefinition } from '@/domain/models/level-definition';
import {
  FakeGenerationClock,
  InMemoryCustomSettingsRepository,
  InMemoryGameRepository,
  InMemoryPlayerSettingsRepository,
  InMemoryWordBankRepository,
} from '@tests/support/fakes/in-memory-repositories';
import { savedGame } from '@tests/support/fixtures/generation';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';

/** Records every dispatched action; optionally holds dispatches until released. */
export function createDispatchSpy() {
  const dispatched: GameAction[] = [];
  const pending: (() => void)[] = [];
  const gate = { hold: false };

  const wrapSession = (session: GameSession): GameSession => ({
    ...session,
    dispatch: (action) => {
      dispatched.push(action);
      if (!gate.hold) {
        return session.dispatch(action);
      }
      return new Promise((resolve, reject) => {
        pending.push(() => {
          session.dispatch(action).then(resolve, reject);
        });
      });
    },
  });

  const releaseAll = () => {
    while (pending.length > 0) {
      pending.shift()?.();
    }
  };

  return { dispatched, gate, wrapSession, releaseAll };
}

/**
 * UI tests show the classic board, whose cards they find by test ID; the 3D board's tests pick it
 * themselves. Setting the store applies at once, before any saved settings load.
 */
export function withClassicBoard<T extends Pick<AppServices, 'playerSettings'>>(services: T): T {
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

/** The services plus the in-memory repositories behind them, for tests that seed or inspect storage. */
export type TestServices = ReturnType<typeof makeServices>;

/**
 * Every game starts from a save, so the first of `levels` is seeded as a fresh Custom game unless
 * `saved` is given. No levels and no save means no game, as on a first launch.
 */
export function makeServices(
  levels: readonly LevelDefinition[],
  saved: GameSaveV2 | null = null,
  wrapSession: (session: GameSession) => GameSession = (session) => session,
  undoMode?: UndoMode,
) {
  const [firstLevel] = levels;
  const games = new InMemoryGameRepository(
    saved ?? (firstLevel === undefined ? null : savedGame(firstLevel)),
  );
  const wordBank = new InMemoryWordBankRepository(TEST_WORD_BANK);
  const seedSource = () => 1;
  const customSettings = new InMemoryCustomSettingsRepository();
  // Each yield moves the clock past the limit, so a Custom search that finds no level times out.
  const clock = new FakeGenerationClock(CUSTOM_TIME_LIMIT_MS);
  const options = createOptionsStore({
    repository: null,
    initial: undoMode === undefined ? {} : { undoMode },
  });
  const playerSettings = createPlayerSettingsStore({
    repository: new InMemoryPlayerSettingsRepository(),
  });
  withClassicBoard({ playerSettings });

  const services = {
    games,
    wordBank,
    seedSource,
    customSettings,
    clock,
    options,
    playerSettings,
    createSession: () =>
      wrapSession(
        createGameSession({
          games,
          wordBank,
          getAssociationCost: () => options.get().associationCost,
          getUndoMode: () => options.get().undoMode,
          getUndoDepth: () => options.get().undoDepth,
        }),
      ),
    loadActiveSave: () => readSave({ games }),
    cancelGame: () => games.clear(),
    createGeneratedGame: (difficulty: Difficulty, control?: SearchControl) =>
      createGeneratedGame({ games, wordBank, seedSource, clock }, difficulty, control),
    loadCustomSettings: () => loadCustomSettings({ customSettings }),
    saveCustomSettings: (settings: CustomSettings) =>
      saveCustomSettings({ customSettings }, settings),
    createCustomGame: (settings: CustomSettings, control?: SearchControl) =>
      createCustomGame({ customSettings, games, wordBank, seedSource, clock }, settings, control),
  };
  // The test services must stay assignable to the contract presentation sees.
  const contract: AppServices = services;
  void contract;
  return services;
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
