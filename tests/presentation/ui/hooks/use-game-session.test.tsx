import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useGameSession } from '@/presentation/hooks/use-game-session';
import { createValidLevel } from '@tests/support/fixtures/levels';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

describe('useGameSession busy guard', () => {
  const level = createValidLevel();
  const callbacks = { onBegin: jest.fn(), onResult: jest.fn(), onSettled: jest.fn() };

  it('keeps `busy` and `isBusy()` in agreement when it is set with no session', async () => {
    const { result } = await renderHook(() => useGameSession(level.id, callbacks), {
      wrapper: makeWrapper(makeServices([level])),
    });
    await waitFor(() => expect(result.current.loaded).not.toBeNull());
    (result.current.sessionRef as { current: unknown }).current = null;

    await act(async () => result.current.setBusy(true));

    expect(result.current.isBusy()).toBe(false);
    expect(result.current.busy).toBe(false);
  });
});
