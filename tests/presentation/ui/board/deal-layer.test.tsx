import { act, render, screen, within } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { useSharedValue } from 'react-native-reanimated';
import type { CardId } from '@/domain/value-objects/card-id';
import { CardRectsContext, type CardRects } from '@/presentation/components/card-rects';
import { DealLayer, type DealLayerProps } from '@/presentation/components/deal-layer';
import type { ViewRef } from '@/presentation/drag/drag-context';
import type { Rect } from '@/presentation/drag/drop-zones';
import { en } from '@/presentation/i18n/strings-en';
import {
  CARD_FLIGHT_MS,
  DEAL_MS,
  DECK_MOVE_MS,
  dealSchedule,
} from '@/presentation/layout/deal-timing';
import { SHUFFLE_CARDS, shufflePose } from '@/presentation/layout/shuffle-pose';
import { selectGameViewModel } from '@/presentation/selectors/game-view-model';
import { cardId, createFixture } from '@tests/support/fixtures/engine';
import {
  BLUE,
  CAT,
  COLORS,
  DOG,
  FLOWERS,
  PETS,
  RED,
  ROSE,
  TOP_LOCK_SPEC,
} from '@tests/support/fixtures/locks';

const LAYER: Rect = { x: 10, y: 100, width: 400, height: 800 };
const PILE: Rect = { x: 310, y: 120, width: 60, height: 84 };
const ORDER: readonly CardId[] = [ROSE, CAT, DOG, BLUE, FLOWERS, PETS, RED, COLORS].map(cardId);

const cardRect = (id: CardId): Rect => ({
  x: 20 + ORDER.indexOf(id) * 10,
  y: 400 + ORDER.indexOf(id) * 5,
  width: 60,
  height: 84,
});

const { level, state } = createFixture(TOP_LOCK_SPEC);
const { tableauColumns } = selectGameViewModel(state, level, { strings: en });
const pileRef = { current: null } as ViewRef;

function rectsOf(missing: CardId | null = null): CardRects {
  return {
    register: () => () => undefined,
    measure: (id) => Promise.resolve(id === missing ? null : cardRect(id)),
    measureView: (ref) => Promise.resolve(ref === pileRef ? PILE : LAYER),
  };
}

/** A deal whose shuffle stopped at `shuffledAt` of a round. */
function ShuffledDealLayer({
  shuffledAt,
  ...props
}: Omit<DealLayerProps, 'shuffleRound'> & { readonly shuffledAt: number }) {
  return <DealLayer {...props} shuffleRound={useSharedValue(shuffledAt)} />;
}

const layer = (
  onDealt: () => void,
  rects: CardRects = rectsOf(),
  fromCentre = false,
  shuffledAt = 0,
): ReactElement => (
  <CardRectsContext.Provider value={rects}>
    <ShuffledDealLayer
      shuffledAt={shuffledAt}
      columns={tableauColumns}
      cardWidth={60}
      cardHeight={84}
      pileRef={pileRef}
      fromCentre={fromCentre}
      onDealt={onDealt}
    />
  </CardRectsContext.Provider>
);

/** Frame by frame, so Reanimated runs the clock. */
async function pass(ms: number) {
  for (let elapsed = 0; elapsed < ms; elapsed += 16) {
    await act(async () => {
      jest.advanceTimersByTime(16);
    });
  }
}

const translateTo = (rect: Rect) => ({
  transform: [{ translateX: rect.x - LAYER.x }, { translateY: rect.y - LAYER.y }],
});

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('DealLayer', () => {
  it('draws one ghost per tableau card, in deal order', async () => {
    await render(layer(jest.fn()));

    const ghosts = screen.getAllByTestId(/^deal-card-/).map((ghost) => ghost.props.testID);
    expect(ghosts).toEqual(ORDER.map((id) => `deal-card-${id}`));
  });

  it('flies a ghost from the pile to its card, and reports the deal once', async () => {
    const onDealt = jest.fn();
    await render(layer(onDealt));
    const last = screen.getByTestId(`deal-card-${COLORS}`);
    const first = screen.getByTestId(`deal-card-${ROSE}`);

    await pass(32);
    expect(last).toHaveAnimatedStyle({ opacity: 0, ...translateTo(PILE) });
    await pass(CARD_FLIGHT_MS);
    expect(first).toHaveAnimatedStyle({ opacity: 1, ...translateTo(cardRect(cardId(ROSE))) });
    await pass(DEAL_MS);

    expect(last).toHaveAnimatedStyle({ opacity: 1, ...translateTo(cardRect(cardId(COLORS))) });
    expect(onDealt).toHaveBeenCalledTimes(1);
  });

  it('shows a top card as a back until the flip, then its word', async () => {
    await render(layer(jest.fn()));
    const back = screen.getByTestId(`deal-back-${FLOWERS}`);
    const front = screen.getByTestId(`deal-front-${FLOWERS}`);
    const { flipStartMs } = dealSchedule(
      tableauColumns.map((column) => column.cards.length),
      false,
    );

    await pass(flipStartMs - 100);
    expect(back).toHaveAnimatedStyle({ opacity: 1 });
    expect(front).toHaveAnimatedStyle({ opacity: 0 });
    await pass(DEAL_MS);

    expect(back).toHaveAnimatedStyle({ opacity: 0 });
    expect(front).toHaveAnimatedStyle({ opacity: 1 });
    expect(within(front).getByText('Flowers')).toBeTruthy();
  });

  it('lands a locked top card as the locked card, which never flips', async () => {
    await render(layer(jest.fn()));
    await pass(DEAL_MS);

    const locked = screen.getByTestId(`deal-card-${COLORS}`);
    expect(within(locked).queryByText('Colors')).toBeNull();
    expect(screen.queryByTestId(`deal-front-${COLORS}`)).toBeNull();
    expect(screen.queryByTestId(`deal-back-${COLORS}`)).toBeNull();
  });

  it('moves the deck of a shuffle from the centre to the pile before the first card', async () => {
    await render(layer(jest.fn(), rectsOf(), true));
    const deck = screen.getByTestId('deal-deck');
    const centre = { x: (LAYER.width - 60) / 2, y: (LAYER.height - 84) / 2 };

    await pass(16);
    expect(screen.getByTestId(`deal-card-${ROSE}`)).toHaveAnimatedStyle({ opacity: 0 });
    await pass(DECK_MOVE_MS);

    expect(deck).toHaveAnimatedStyle({
      transform: [
        { translateX: PILE.x - LAYER.x - centre.x },
        { translateY: PILE.y - LAYER.y - centre.y },
      ],
    });
  });

  it('takes over the deck where the shuffle left it, and closes it on the way', async () => {
    await render(layer(jest.fn(), rectsOf(), true, 0.5));
    const poses = Array.from({ length: SHUFFLE_CARDS }, (_, index) => shufflePose(0.5, index, 60));

    poses.forEach(({ translateX, rotate }, index) =>
      expect(screen.getByTestId(`deal-deck-card-${index}`)).toHaveAnimatedStyle({
        transform: [{ translateX }, { rotate: `${rotate}deg` }],
      }),
    );
    await pass(DECK_MOVE_MS + 32);

    expect(screen.getByTestId('deal-deck-card-1')).toHaveAnimatedStyle({
      transform: [{ translateX: 0 }, { rotate: '0deg' }],
    });
  });

  it('has no deck without a shuffle', async () => {
    await render(layer(jest.fn()));

    expect(screen.queryByTestId('deal-deck')).toBeNull();
  });

  it('ends at once when a card cannot be measured', async () => {
    const onDealt = jest.fn();

    await render(layer(onDealt, rectsOf(cardId(RED))));

    expect(onDealt).toHaveBeenCalledTimes(1);
    expect(screen.queryAllByTestId(/^deal-card-/)).toHaveLength(0);
  });

  it('reports nothing after it is gone', async () => {
    const onDealt = jest.fn();
    const view = await render(layer(onDealt, rectsOf(cardId(RED))));
    onDealt.mockClear();
    let answer: (rect: Rect) => void = () => undefined;
    const slow: CardRects = {
      ...rectsOf(),
      measure: () => new Promise((resolve) => (answer = resolve)),
    };
    const second = await render(layer(onDealt, slow));

    await second.unmount();
    await act(async () => answer(cardRect(cardId(ROSE))));
    await pass(DEAL_MS);

    expect(onDealt).not.toHaveBeenCalled();
    await view.unmount();
  });
});
