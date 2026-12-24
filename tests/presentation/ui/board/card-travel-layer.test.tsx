import { render, screen, waitFor } from '@testing-library/react-native';
import { CardRectsContext, type BoardRects } from '@/presentation/components/card-rects';
import { CardTravelLayer, type ActiveTravel } from '@/presentation/components/card-travel-layer';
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
    ]);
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
