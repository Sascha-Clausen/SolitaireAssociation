import { act, render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { Dimensions } from 'react-native';
import type { LevelDefinition } from '@/domain/models/level-definition';
import type { CardId } from '@/domain/value-objects/card-id';
import type { ViewRef } from '@/presentation/drag/drag-context';
import type { Rect } from '@/presentation/drag/drop-zones';
import { calculateBoardLayout } from '@/presentation/layout/board-layout';
import { GameScreen } from '@/presentation/screens/game-screen';
import { TEST_CARD_IDS, createValidLevel } from '@tests/support/fixtures/levels';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const { categoryFlowers, tulip, rose, categoryPets, cat, dog } = TEST_CARD_IDS;
const base = createValidLevel();
/** Pets can go straight to a slot; the draws are Tulip, a wrong word for it, and then Dog. */
const level: LevelDefinition = {
  ...base,
  cards: base.cards.map((card) => ({
    ...card,
    faceUp: [categoryPets, rose, categoryFlowers].includes(card.id),
  })),
  tableau: [[cat, categoryPets], [rose], [categoryFlowers]],
  drawPile: [dog, tulip],
};

const PHONE = { width: 393, height: 851, scale: 2, fontScale: 1 };
const { cardSize: CARD } = calculateBoardLayout({
  windowWidth: PHONE.width,
  windowHeight: PHONE.height,
  reservedHeight: 0,
  columnCount: level.tableau.length,
  slotCount: level.foundationSlots,
});
// As on the board, slot 0 begins 17 points below the dragged card's place, so the centre of a card
// at its place is within one card width of the slot.
const SLOT_TOP = 100 + CARD.height + 17;
const TO_SLOT = CARD.height + 17;

const measure = async (ref: ViewRef): Promise<Rect | null> => {
  const node = ref.current as unknown as { props?: { testID?: string; collapsable?: boolean } };
  const testID = node?.props?.testID ?? '';
  const slot = /^foundation-slot-(\d+)$/.exec(testID);
  if (slot) return { x: 230 + Number(slot[1]) * (CARD.width + 10), y: SLOT_TOP, ...CARD };
  const column = /^tableau-column-(\d+)$/.exec(testID);
  if (column) return { x: Number(column[1]) * (CARD.width + 10), y: SLOT_TOP + 150, ...CARD };
  return node?.props?.collapsable === false
    ? { x: 200, y: 100, ...CARD }
    : { x: 0, y: 0, width: 1000, height: 1000 };
};

/** Drags a card across the board and releases it, at rest, this far from its place. */
async function dragAndRelease(id: CardId, translationX: number, translationY: number) {
  await act(async () => {
    fireGestureHandler(getByGestureTestId(`drag-card-${id}`), [
      { oldState: 0, state: 2 },
      { oldState: 2, state: 4 },
      { oldState: 4, state: 4, translationX: 150, translationY: 200 },
      { oldState: 4, state: 5, translationX, translationY },
    ]);
  });
}

const expectMovesSpent = (spent: number) =>
  waitFor(() =>
    expect(
      within(screen.getByTestId('moves-pill')).getByText(String(level.moves - spent)),
    ).toBeTruthy(),
  );

/** Pets lies in slot 0, below the waste pile, and Tulip is on the pile: two moves. */
async function openWithTulipDrawn() {
  const Wrapper = makeWrapper(makeServices([level]));
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={level.id} dragMeasure={measure} />
      </Wrapper>
    </TestSafeArea>,
  );
  await screen.findByText('Custom');
  await dragAndRelease(categoryPets, 0, TO_SLOT);
  await expectMovesSpent(1);
  await userEvent.setup().press(screen.getByTestId('draw-pile-button'));
  await expectMovesSpent(2);
}

describe('dropping a waste card back on the waste pile', () => {
  const initial = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  beforeEach(() => {
    Dimensions.set({ window: PHONE, screen: PHONE });
  });
  afterEach(() => {
    Dimensions.set(initial);
  });

  it('costs no move with a foundation slot right below the pile', async () => {
    await openWithTulipDrawn();

    await dragAndRelease(tulip, 0, 0);

    await expectMovesSpent(2);
    expect(screen.getByTestId(`waste-card-${tulip}`)).toBeTruthy();
  });

  it('costs no move over the older cards of the pile', async () => {
    await openWithTulipDrawn();
    await userEvent.setup().press(screen.getByTestId('draw-pile-button'));
    await expectMovesSpent(3);

    // Beside the top card's own place, over the strip of the card below it; low enough that slot 0
    // is nearer than the top card alone.
    await dragAndRelease(dog, CARD.width / 2 + 25, CARD.height / 2 - 2);

    await expectMovesSpent(3);
    expect(screen.getByTestId(`waste-card-${dog}`)).toBeTruthy();
  });

  it('still costs a move when a wrong word is dropped on the slot', async () => {
    await openWithTulipDrawn();

    await dragAndRelease(tulip, 0, TO_SLOT);

    await expectMovesSpent(3);
  });
});
