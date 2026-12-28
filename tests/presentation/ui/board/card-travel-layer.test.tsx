import { render, screen, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { CardRectsContext, type BoardRects } from '@/presentation/components/card-rects';
import { CardTravelLayer, type ActiveTravel } from '@/presentation/components/card-travel-layer';
import { DEFAULT_THEME } from '@/presentation/themes';
import { cardId } from '@tests/support/fixtures/engine';
import { fakeBoardRects } from '@tests/support/ui/board-rects';

const travel: ActiveTravel = {
  id: 7,
  cardIds: [cardId('card')],
  cards: [
    {
      id: cardId('card'),
      kind: 'word',
      label: 'Rose',
      faceUp: true,
      selected: false,
      draggable: false,
      dragStackCardIds: [],
    },
  ],
  from: { kind: 'card', cardId: cardId('card') },
  to: { kind: 'drawPile' },
  turn: 'toBack',
  delayMs: 0,
  durationMs: 200,
  landing: 'stay',
  under: true,
  fromRect: { x: 0, y: 0, width: 60, height: 84 },
  pileWasEmpty: false,
};

async function renderLayer(rects: BoardRects, item: ActiveTravel = travel) {
  const onTravelDone = jest.fn();
  await render(
    <CardRectsContext.Provider value={rects}>
      <CardTravelLayer
        travels={[item]}
        cardWidth={60}
        cardHeight={84}
        onTravelDone={onTravelDone}
      />
    </CardRectsContext.Provider>,
  );
  return onTravelDone;
}

describe('CardTravelLayer', () => {
  it('draws the flying card and reports the landing', async () => {
    const onTravelDone = await renderLayer(fakeBoardRects());

    expect(screen.getByTestId('card-travel-card')).toBeTruthy();
    expect(screen.getByTestId('card-travel-pile-cover')).toBeTruthy();
    await waitFor(() => expect(onTravelDone).toHaveBeenCalledWith(7));
  });

  it('starts at the origin in the very first frame', async () => {
    await renderLayer(fakeBoardRects(), {
      ...travel,
      fromRect: { x: 30, y: 40, width: 60, height: 84 },
    });

    // What Reanimated mounts the view with, before its first update on the UI thread.
    const styles = [screen.getByTestId('card-travel-card').props.style].flat(5) as {
      transform?: unknown;
    }[];
    expect(styles.find((style) => style?.transform)?.transform).toEqual([
      { translateX: 30 },
      { translateY: 40 },
      { scale: 1 },
    ]);
  });

  it('slides a card out from under the pile', async () => {
    const out: ActiveTravel = {
      ...travel,
      from: { kind: 'drawPile' },
      to: { kind: 'slot', slotIndex: 0 },
      turn: 'toFace',
      fromRect: { x: 30, y: 40, width: 60, height: 84 },
    };
    await renderLayer(fakeBoardRects(), out);

    expect(screen.getByTestId('card-travel-pile-cover')).toHaveStyle({
      transform: [{ translateX: 30 }, { translateY: 40 }],
    });
  });

  it('writes the word of a covered card in its strip, as in a column', async () => {
    const top = { ...travel.cards[0], id: cardId('top'), label: 'Tulip' };
    await renderLayer(fakeBoardRects(), {
      ...travel,
      cardIds: [cardId('card'), cardId('top')],
      cards: [travel.cards[0], top],
      to: { kind: 'card', cardId: cardId('card') },
      turn: 'none',
      under: false,
    });

    expect(screen.getByTestId('travel-card-card-strip')).toBeTruthy();
    expect(screen.queryByTestId('travel-card-top-strip')).toBeNull();
  });

  it('casts one shadow at each end of a flying stack, not one per card', async () => {
    const stack = ['low', 'middle', 'top'].map((id) => ({ ...travel.cards[0], id: cardId(id) }));
    await renderLayer(fakeBoardRects(), {
      ...travel,
      cardIds: stack.map(({ id }) => id),
      cards: stack,
      to: { kind: 'slot', slotIndex: 0 },
      turn: 'none',
      under: false,
    });

    const shadowOf = (id: string) =>
      StyleSheet.flatten(screen.getByTestId(`travel-card-${id}`).props.style).boxShadow;
    expect(shadowOf('low')).toEqual(DEFAULT_THEME.shadows.card.boxShadow);
    expect(shadowOf('middle')).toBeUndefined();
    expect(shadowOf('top')).toEqual(DEFAULT_THEME.shadows.card.boxShadow);
  });

  it('leaves the pile copy out when the pile was empty', async () => {
    await renderLayer(fakeBoardRects(), { ...travel, pileWasEmpty: true });

    expect(screen.queryByTestId('card-travel-pile-cover')).toBeNull();
  });

  it('drops a flight whose target is not on the board', async () => {
    const onTravelDone = await renderLayer(fakeBoardRects(() => true));

    expect(screen.queryByTestId('card-travel-card')).toBeNull();
    expect(onTravelDone).toHaveBeenCalledWith(7);
  });
});
