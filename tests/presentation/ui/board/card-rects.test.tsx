import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { CardRectsProvider, useCardRects } from '@/presentation/components/card-rects';
import { cardId } from '@tests/support/fixtures/engine';

const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <CardRectsProvider>{children}</CardRectsProvider>
);

describe('CardRectsProvider', () => {
  it('gives a card the same ref callback on every render, so React keeps its view registered', async () => {
    const { result, rerender } = await renderHook(() => useCardRects(), { wrapper });
    const first = result.current.register(cardId('card'));

    await rerender({});

    expect(result.current.register(cardId('card'))).toBe(first);
    expect(result.current.register(cardId('other'))).not.toBe(first);
  });

  it('reads no rectangle for a card that is not on the board', async () => {
    const { result } = await renderHook(() => useCardRects(), { wrapper });

    await expect(result.current.measure(cardId('missing'))).resolves.toBeNull();
  });
});
