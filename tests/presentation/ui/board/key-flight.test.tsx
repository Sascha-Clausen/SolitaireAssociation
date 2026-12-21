import { act, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type { CardId } from '@/domain/value-objects/card-id';
import { CardRectsContext, type CardRects } from '@/presentation/components/card-rects';
import { KeyFlightLayer, type KeyFlight } from '@/presentation/components/key-flight-layer';
import { cardId } from '@tests/support/fixtures/engine';

const flight: KeyFlight = {
  id: 1,
  keyCardId: cardId('key'),
  lockCardId: cardId('lock'),
  color: 'violet',
  lockBuried: false,
};

function rectsOf(known: Readonly<Record<string, boolean>>): CardRects {
  const rect = { x: 10, y: 20, width: 60, height: 84 };
  return {
    register: () => () => undefined,
    measure: (id: CardId) => Promise.resolve(known[id] ? rect : null),
    measureView: () => Promise.resolve({ x: 0, y: 0, width: 400, height: 800 }),
  };
}

const withRects = (rects: CardRects, children: ReactNode) => (
  <CardRectsContext.Provider value={rects}>{children}</CardRectsContext.Provider>
);

describe('KeyFlightLayer', () => {
  it('flies a key between its card and its lock, then reports it landed', async () => {
    const onFlightDone = jest.fn();
    await render(
      withRects(
        rectsOf({ key: true, lock: true }),
        <KeyFlightLayer flights={[flight]} onFlightDone={onFlightDone} />,
      ),
    );

    expect(await screen.findByTestId('key-flight-key')).toBeTruthy();
    await waitFor(() => expect(onFlightDone).toHaveBeenCalledWith(1));
  });

  it('drops a flight whose lock is not on the board, without drawing anything', async () => {
    const onFlightDone = jest.fn();
    await render(
      withRects(
        rectsOf({ key: true, lock: false }),
        <KeyFlightLayer flights={[flight]} onFlightDone={onFlightDone} />,
      ),
    );

    await waitFor(() => expect(onFlightDone).toHaveBeenCalledWith(1));
    expect(screen.queryByTestId('key-flight-key')).toBeNull();
    await act(async () => undefined);
  });
});
