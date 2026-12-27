import { act, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import {
  BoardEffectsContext,
  NO_BOARD_EFFECTS,
} from '@/presentation/components/board-effects-context';
import { CardMotion } from '@/presentation/components/card-motion';
import { cardId } from '@tests/support/fixtures/engine';

const CARD = cardId('card');

const ui = (effects: Partial<typeof NO_BOARD_EFFECTS>) => (
  <BoardEffectsContext.Provider value={{ ...NO_BOARD_EFFECTS, ...effects }}>
    <CardMotion cardId={CARD}>
      <Text>card</Text>
    </CardMotion>
  </BoardEffectsContext.Provider>
);

afterEach(() => {
  jest.useRealTimers();
});

describe('CardMotion', () => {
  it('lifts a selected card by 5 points and sets it down again', async () => {
    jest.useFakeTimers();
    const view = await render(ui({}));

    await view.rerender(ui({ liftedCardIds: new Set([CARD]) }));
    await act(async () => jest.advanceTimersByTime(200));
    expect(screen.getByTestId('card-motion-card')).toHaveAnimatedStyle({
      transform: [{ translateX: 0 }, { translateY: -5 }],
    });

    await view.rerender(ui({}));
    await act(async () => jest.advanceTimersByTime(200));
    expect(screen.getByTestId('card-motion-card')).toHaveAnimatedStyle({
      transform: [{ translateX: 0 }, { translateY: 0 }],
    });
  });
});
