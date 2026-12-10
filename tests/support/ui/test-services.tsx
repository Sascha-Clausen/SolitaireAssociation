import { createOptionsStore } from '@/application/options/options-store';
import { createPlayerSettingsStore } from '@/application/player-settings/player-settings-store';
import type { ReactNode } from 'react';
import { createGameSession, type GameSession } from '@/application/game-session';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import type { UndoMode } from '@/application/undo-mode';
import { createCustomGame, CUSTOM_TIME_LIMIT_MS } from '@/application/use-cases/create-custom-game';
import { createGeneratedGame } from '@/application/use-cases/create-generated-game';
import { loadCustomSettings } from '@/application/use-cases/load-custom-settings';
import type { AppServices } from '@/infrastructure/services/composition-root';
import { ServicesProvider } from '@/infrastructure/services/services-provider';
import type { LevelDefinition } from '@/domain/models/level-definition';
import {
  FakeGenerationClock,
  InMemoryCustomSettingsRepository,
  InMemoryGameRepository,
  InMemoryLevelRepository,
  InMemoryPlayerSettingsRepository,
  InMemoryProgressRepository,
  InMemoryWordBankRepository,
} from '@tests/support/fakes/in-memory-repositories';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';

export function makeServices(
  levels: readonly LevelDefinition[],
  saved: GameSaveV2 | null = null,
  wrapSession: (session: GameSession) => GameSession = (session) => session,
  undoMode?: UndoMode,
): AppServices {
  const levelRepository = new InMemoryLevelRepository(levels);
  const games = new InMemoryGameRepository(saved);
  const progress = new InMemoryProgressRepository();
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

  return {
    levels: levelRepository,
    games,
    progress,
    wordBank,
    seedSource,
    customSettings,
    clock,
    options,
    playerSettings,
    createSession: () =>
      wrapSession(
        createGameSession({
          levels: levelRepository,
          games,
          progress,
          wordBank,
          getAssociationCost: () => options.get().associationCost,
          getUndoMode: () => options.get().undoMode,
          getUndoDepth: () => options.get().undoDepth,
        }),
      ),
    createGeneratedGame: (difficulty) =>
      createGeneratedGame({ games, wordBank, seedSource, clock }, difficulty),
    loadCustomSettings: () => loadCustomSettings({ customSettings }),
    createCustomGame: (settings) =>
      createCustomGame({ customSettings, games, wordBank, seedSource, clock }, settings),
  };
}

export function makeWrapper(services: AppServices) {
  return function Wrapper({ children }: { readonly children: ReactNode }) {
    return <ServicesProvider services={services}>{children}</ServicesProvider>;
  };
}
