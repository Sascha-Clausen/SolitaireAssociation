import { loadLevelSelect } from '@/application/use-cases/load-level-select';
import { createOptionsStore } from '@/application/options/options-store';
import { createPlayerSettingsStore } from '@/application/player-settings/player-settings-store';
import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import type { AppServices } from '@/application/app-services';
import type { LevelRepository } from '@/application/ports/level-repository';
import { ServicesProvider } from '@/presentation/services-context';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { useGame } from '@/presentation/hooks/use-game';
import { useLevelSelect } from '@/presentation/hooks/use-level-select';
import { initializeGameState } from '@/domain/services/game-initializer';
import { createValidLevel } from '@tests/support/fixtures/levels';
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
import { MemoryStorage } from '@tests/support/fakes/memory-storage';

function makeWrapper(services: AppServices) {
  return function Wrapper({ children }: { readonly children: ReactNode }) {
    return <ServicesProvider services={services}>{children}</ServicesProvider>;
  };
}

function createLevelSelectServices(
  levels: LevelRepository,
  options: { saved?: GameSaveV2; completedLevelIds?: readonly string[] } = {},
): AppServices {
  const games = new InMemoryGameRepository(options.saved ?? null);
  const progress = new InMemoryProgressRepository({
    completedLevelIds: options.completedLevelIds ?? [],
  });
  return {
    devToolsEnabled: false,
    loadLevelSelect: () => loadLevelSelect({ levels, games, progress }),
    loadActiveSave: async () => null,
    cancelGame: async () => undefined,
    findNextShippedLevelId: async () => null,
    options: createOptionsStore({ repository: null }),
    playerSettings: createPlayerSettingsStore({
      repository: new InMemoryPlayerSettingsRepository(),
    }),
    createSession: () => {
      throw new Error('createSession is not used by the level-select hook.');
    },
    createGeneratedGame: async () => {
      throw new Error('createGeneratedGame is not used by the level-select hook.');
    },
    loadCustomSettings: async () => {
      throw new Error('loadCustomSettings is not used by the level-select hook.');
    },
    createCustomGame: async () => {
      throw new Error('createCustomGame is not used by the level-select hook.');
    },
  };
}

describe('useLevelSelect', () => {
  it('loads levels, progress, and the continue level', async () => {
    const level = createValidLevel();
    const services = createLevelSelectServices(new InMemoryLevelRepository([level]), {
      saved: { level, generation: null, state: initializeGameState(level) },
    });

    const { result } = await renderHook(() => useLevelSelect(), {
      wrapper: makeWrapper(services),
    });

    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.error).toBeNull();
    expect(result.current.viewModel?.items).toHaveLength(1);
    expect(result.current.viewModel?.continueItem?.id).toBe(level.id);
    expect(result.current.viewModel?.completedCount).toBe(0);
  });

  it('reports a load failure and can retry', async () => {
    const failingLevels: LevelRepository = {
      list: async () => {
        throw new Error('storage down');
      },
      load: async () => null,
    };
    const services = createLevelSelectServices(failingLevels);

    const { result } = await renderHook(() => useLevelSelect(), {
      wrapper: makeWrapper(services),
    });

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toBe('storage down');
    expect(result.current.viewModel).toBeNull();

    await act(async () => {
      result.current.reload();
    });

    await waitFor(() => expect(result.current.error).toBe('storage down'));
    expect(result.current.loading).toBe(false);
  });
});

describe('useGame', () => {
  function createGameServices() {
    return createAppServices({ storage: new MemoryStorage() });
  }

  it('loads a level and projects the board', async () => {
    const services = createGameServices();

    const { result } = await renderHook(() => useGame('level-001'), {
      wrapper: makeWrapper(services),
    });

    await waitFor(() => expect(result.current.phase).toBe('ready'));

    expect(result.current.level?.name).toBe('First Bloom');
    expect(result.current.state?.levelId).toBe('level-001');
    expect(result.current.viewModel?.levelName).toBe('First Bloom');
    expect(result.current.viewModel?.tableauColumns).toHaveLength(5);
    expect(result.current.error).toBeNull();
  });

  it('reports a missing level and reloads it', async () => {
    const services = createGameServices();

    const { result } = await renderHook(() => useGame('level-missing'), {
      wrapper: makeWrapper(services),
    });

    await waitFor(() => expect(result.current.phase).toBe('error'));
    expect(result.current.error?.message).toMatch(/level-missing/);

    await act(async () => {
      result.current.reload();
    });

    await waitFor(() => expect(result.current.phase).toBe('error'));
    expect(result.current.viewModel).toBeNull();
  });

  it('restarts the loaded level', async () => {
    const services = createGameServices();

    const { result } = await renderHook(() => useGame('level-001'), {
      wrapper: makeWrapper(services),
    });
    await waitFor(() => expect(result.current.phase).toBe('ready'));

    await act(async () => {
      await result.current.restart();
    });

    expect(result.current.phase).toBe('ready');
    expect(result.current.viewModel?.movesRemaining).toBe(80);
    expect(result.current.error).toBeNull();
  });
});
