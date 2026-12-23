import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { AppServices } from '@/application/app-services';
import { ServicesProvider } from '@/presentation/services-context';
import { createAppServices } from '@/infrastructure/services/composition-root';
import { useGame } from '@/presentation/hooks/use-game';
import { MemoryStorage } from '@tests/support/fakes/memory-storage';
import { seedBloomGame } from '@tests/support/fixtures/seed-game';

function makeWrapper(services: AppServices) {
  return function Wrapper({ children }: { readonly children: ReactNode }) {
    return <ServicesProvider services={services}>{children}</ServicesProvider>;
  };
}

describe('useGame', () => {
  /** Services over storage that holds a fresh game of the "First Bloom" fixture level. */
  async function createGameServices() {
    const storage = new MemoryStorage();
    const { id } = await seedBloomGame(storage);
    return { services: createAppServices({ storage }), levelId: id };
  }

  it('loads nothing while there is no level yet', async () => {
    const { services } = await createGameServices();
    const createSession = jest.spyOn(services, 'createSession');

    const { result } = await renderHook(() => useGame(null), { wrapper: makeWrapper(services) });
    await act(async () => undefined);

    expect(result.current.board.phase).toBe('loading');
    expect(result.current.board.viewModel).toBeNull();
    expect(createSession).not.toHaveBeenCalled();
  });

  it('loads a level and projects the board', async () => {
    const { services, levelId } = await createGameServices();

    const { result } = await renderHook(() => useGame(levelId), {
      wrapper: makeWrapper(services),
    });

    await waitFor(() => expect(result.current.board.phase).toBe('ready'));

    expect(result.current.board.level?.name).toBe('First Bloom');
    expect(result.current.board.state?.levelId).toBe(levelId);
    expect(result.current.board.viewModel?.levelName).toBe('Custom');
    expect(result.current.board.viewModel?.tableauColumns).toHaveLength(5);
    expect(result.current.board.error).toBeNull();
  });

  it('reports a missing level and reloads it', async () => {
    const { services } = await createGameServices();

    const { result } = await renderHook(() => useGame('level-missing'), {
      wrapper: makeWrapper(services),
    });

    await waitFor(() => expect(result.current.board.phase).toBe('error'));
    expect(result.current.board.error?.message).toMatch(/level-missing/);

    await act(async () => {
      result.current.commands.reload();
    });

    await waitFor(() => expect(result.current.board.phase).toBe('error'));
    expect(result.current.board.viewModel).toBeNull();
  });

  it('restarts the loaded level', async () => {
    const { services, levelId } = await createGameServices();

    const { result } = await renderHook(() => useGame(levelId), {
      wrapper: makeWrapper(services),
    });
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));

    await act(async () => {
      await result.current.commands.restart();
    });

    expect(result.current.board.phase).toBe('ready');
    expect(result.current.board.viewModel?.movesRemaining).toBe(80);
    expect(result.current.board.error).toBeNull();
  });
});
