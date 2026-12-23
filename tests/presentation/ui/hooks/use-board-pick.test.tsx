import { act, renderHook } from '@testing-library/react-native';
import { useBoardPick } from '@/presentation/hooks/use-board-pick';
import type { Selection } from '@/presentation/models/selection';
import { TEST_CARD_IDS } from '@tests/support/fixtures/levels';

describe('useBoardPick', () => {
  const selection: Selection = { kind: 'waste', cardId: TEST_CARD_IDS.tulip };

  async function renderPick() {
    return renderHook(({ sessionKey }: { sessionKey: string }) => useBoardPick(sessionKey), {
      initialProps: { sessionKey: 'first' },
    });
  }

  it('gives a selected card at once, before React has rendered', async () => {
    const { result } = await renderPick();

    await act(async () => {
      result.current.selectCard(selection);
      expect(result.current.getPick()).toEqual({ kind: 'card', selection });
      expect(result.current.pick).toBeNull();
    });

    expect(result.current.pick).toEqual({ kind: 'card', selection });
  });

  it('replaces a selected card with a Send back pick', async () => {
    const { result } = await renderPick();
    await act(async () => result.current.selectCard(selection));

    await act(async () => result.current.startSendBack());

    expect(result.current.pick).toEqual({ kind: 'send-back' });
  });

  it('ends only a Send back pick', async () => {
    const { result } = await renderPick();
    await act(async () => result.current.selectCard(selection));

    await act(async () => expect(result.current.endSendBack()).toBe(false));
    expect(result.current.pick).toEqual({ kind: 'card', selection });

    await act(async () => result.current.startSendBack());
    await act(async () => expect(result.current.endSendBack()).toBe(true));
    await act(async () => expect(result.current.endSendBack()).toBe(false));
    expect(result.current.pick).toBeNull();
  });

  it('is empty for a new session', async () => {
    const { result, rerender } = await renderPick();
    await act(async () => result.current.selectCard(selection));

    await rerender({ sessionKey: 'second' });

    expect(result.current.pick).toBeNull();
    expect(result.current.getPick()).toBeNull();
  });
});
