import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { GameSession } from '@/application/game-session';
import { useGameSession, useSessionKey } from '@/presentation/hooks/use-game-session';
import { createValidLevel } from '@tests/support/fixtures/levels';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

describe('useGameSession', () => {
  const level = createValidLevel();
  const callbacks = { onBegin: jest.fn(), onResult: jest.fn(), onSettled: jest.fn() };

  beforeEach(() => jest.clearAllMocks());

  async function renderSession(wrapSession?: (session: GameSession) => GameSession) {
    const services = makeServices([level], null, wrapSession);
    const { result } = await renderHook(
      () => {
        const { sessionKey, reload } = useSessionKey(level.id);
        return { ...useGameSession(level.id, sessionKey, callbacks), reload };
      },
      { wrapper: makeWrapper(services) },
    );
    return result;
  }

  it('takes no action before the level has loaded', async () => {
    const result = await renderSession((session) => ({
      ...session,
      load: () => new Promise<never>(() => undefined),
    }));

    expect(result.current.getSession()).toBeNull();
    expect(result.current.runAction({ type: 'DRAW_CARD' })).toBeNull();
    expect(callbacks.onBegin).not.toHaveBeenCalled();
    expect(result.current.error).toBeNull();
  });

  it('takes no action while it is held', async () => {
    const result = await renderSession();
    await waitFor(() => expect(result.current.loaded).not.toBeNull());

    result.current.hold();
    expect(result.current.getSession()).toBeNull();
    expect(result.current.runAction({ type: 'DRAW_CARD' })).toBeNull();
    expect(callbacks.onBegin).not.toHaveBeenCalled();

    result.current.release();
    await act(async () => {
      expect(result.current.runAction({ type: 'DRAW_CARD' })).not.toBeNull();
    });
    expect(callbacks.onBegin).toHaveBeenCalledTimes(1);
    expect(callbacks.onSettled).toHaveBeenCalledTimes(1);
  });

  it('starts a free session after a reload, even when the old one was held', async () => {
    const result = await renderSession();
    await waitFor(() => expect(result.current.loaded).not.toBeNull());
    const old = result.current.getSession();

    result.current.hold();
    await act(async () => result.current.reload());
    await waitFor(() => expect(result.current.getSession()).not.toBeNull());

    expect(result.current.getSession()).not.toBe(old);
  });
});
