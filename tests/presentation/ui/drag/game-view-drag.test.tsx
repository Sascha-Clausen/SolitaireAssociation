import { act, render, screen, within } from '@testing-library/react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { initializeGameState } from '@/domain/services/game-initializer';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import type { Card } from '@/domain/entities/card';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { type CardId, unsafeCardId } from '@/domain/value-objects/card-id';
import { GameView } from '@/presentation/components/game-view';
import type { ViewRef } from '@/presentation/drag/drag-context';
import type { Rect } from '@/presentation/drag/drop-zones';
import type { Destination } from '@/presentation/models/destination';
import { selectGameViewModel } from '@/presentation/selectors/game-view-model';
import { TEST_CARD_IDS, TEST_CATEGORY_IDS, createValidLevel } from '@tests/support/fixtures/levels';
import { TestSafeArea } from '@tests/support/ui/test-utils';

let mockReduced = false;
jest.mock('@/presentation/hooks/use-reduced-motion', () => ({
  useReducedMotion: () => mockReduced,
}));

const level = createValidLevel();
const { tulip, categoryPets, cat, categoryFlowers } = TEST_CARD_IDS;

/** The shared fixture has two draw cards; a five-card waste needs three more. */
const extraWords: readonly Card[] = ['Ferret', 'Goat', 'Hamster'].map(
  (text, index): Card => ({
    id: unsafeCardId(`word-pets-extra-${index}`),
    type: 'word',
    categoryId: TEST_CATEGORY_IDS.pets,
    text,
    faceUp: false,
  }),
);
const wideLevel: LevelDefinition = {
  ...level,
  cards: [...level.cards, ...extraWords],
  drawPile: [...level.drawPile, ...extraWords.map((card) => card.id)],
};

const SOURCE_RECT: Rect = { x: 0, y: 300, width: 50, height: 70 };
const BOARD_RECT: Rect = { x: 0, y: 0, width: 1000, height: 1000 };

/** Fixed layout: foundation slots on top, tableau columns below, 100px apart. */
const rectFor = (testID: string | undefined): Rect | null => {
  if (testID === 'foundation-scroll') return { x: 0, y: 0, width: 1000, height: 150 };
  if (testID === 'tableau-scroll') return { x: 0, y: 200, width: 1000, height: 600 };
  const slot = /^foundation-slot-(\d+)$/.exec(testID ?? '');
  if (slot) return { x: Number(slot[1]) * 100, y: 0, width: 90, height: 100 };
  const column = /^tableau-column-(\d+)$/.exec(testID ?? '');
  if (column) return { x: Number(column[1]) * 100, y: 300, width: 90, height: 200 };
  return null;
};

/** Zones and scroll clips are identified by testID; the unidentified refs are source/board. */
const dragMeasure = async (ref: ViewRef): Promise<Rect | null> => {
  const node = ref.current as unknown as { props?: { testID?: string; collapsable?: boolean } };
  const known = rectFor(node?.props?.testID);
  if (known) return known;
  return node?.props?.collapsable === false ? SOURCE_RECT : BOARD_RECT;
};

const withWaste = (state: GameState, draws: number): GameState => {
  let current = state;
  for (let i = 0; i < draws; i += 1) {
    const result = validateGameAction(current, { type: 'DRAW_CARD' });
    if (!result.ok) throw new Error('Cannot draw in fixture.');
    current = gameReducer(current, result.action).state;
  }
  return current;
};

async function setup(
  state: GameState = initializeGameState(level),
  keepDragging = false,
  sourceLevel: LevelDefinition = level,
) {
  const onCardDragStart = jest.fn((id: CardId) => [id] as readonly CardId[] | null);
  const onCardDrop = jest.fn((_d: Destination | null) =>
    keepDragging ? new Promise<'rejected'>(() => {}) : Promise.resolve('rejected' as const),
  );
  const onCardDragCancel = jest.fn();
  const viewModel = selectGameViewModel(state, sourceLevel);
  const ui = (menuVisible: boolean) => (
    <TestSafeArea>
      <GameView
        viewModel={viewModel}
        onCardDragStart={onCardDragStart}
        onCardDrop={onCardDrop}
        onCardDragCancel={onCardDragCancel}
        dragMeasure={dragMeasure}
        menuVisible={menuVisible}
      />
    </TestSafeArea>
  );
  const { rerender } = await render(ui(false));
  const openMenu = async () => {
    await rerender(ui(true));
  };
  return { state, onCardDragStart, onCardDrop, onCardDragCancel, openMenu };
}

const lift = { oldState: 0, state: 2 } as const;
const activate = { oldState: 2, state: 4 } as const;

const dragCard = async (id: CardId, dx: number, dy: number, release = true) => {
  await act(async () => {
    fireGestureHandler(getByGestureTestId(`drag-card-${id}`), [
      lift,
      activate,
      { oldState: 4, state: 4, translationX: dx, translationY: dy },
      ...(release ? [{ oldState: 4, state: 5, translationX: dx, translationY: dy } as const] : []),
    ]);
  });
};

const scrollIds = ['foundation-scroll', 'tableau-scroll'] as const;

describe('GameView drag wiring', () => {
  beforeEach(() => {
    mockReduced = false;
  });

  describe('which cards are draggable', () => {
    it('wraps face-up draggable tableau cards only', async () => {
      await setup();

      expect(getByGestureTestId(`drag-card-${tulip}`)).toBeTruthy();
      expect(getByGestureTestId(`drag-card-${categoryPets}`)).toBeTruthy();
      expect(getByGestureTestId(`drag-card-${cat}`)).toBeTruthy();
      expect(() => getByGestureTestId(`drag-card-${categoryFlowers}`)).toThrow();
    });

    it('wraps only the waste top card', async () => {
      const state = withWaste(initializeGameState(level), 2);
      const [buried, top] = state.wastePile;
      await setup(state);

      expect(getByGestureTestId(`drag-card-${top}`)).toBeTruthy();
      expect(() => getByGestureTestId(`drag-card-${buried}`)).toThrow();
    });

    it('hides the rotated word of the card beneath while the waste top card is carried', async () => {
      const state = withWaste(initializeGameState(level), 2);
      const [buried, top] = state.wastePile;
      await setup(state, true);
      expect(
        screen.getByTestId(`waste-strip-${buried}`, { includeHiddenElements: true }),
      ).toBeTruthy();

      await dragCard(top, 200, 0, false);

      expect(
        screen.queryByTestId(`waste-strip-${buried}`, { includeHiddenElements: true }),
      ).toBeNull();
      const buriedCard = state.cards[buried];
      const buriedLabel = buriedCard.type === 'word' ? buriedCard.text : buriedCard.name;
      expect(
        within(screen.getByTestId(`waste-card-${buried}`)).getByText(buriedLabel),
      ).toBeTruthy();
    });
  });

  describe('dropping', () => {
    it('reports the drag start with the card id', async () => {
      const t = await setup();

      await dragCard(tulip, 0, 0, false);

      expect(t.onCardDragStart).toHaveBeenCalledWith(tulip);
    });

    it('drops on the tableau column under the release point', async () => {
      const t = await setup();

      // Source centre is (25, 335); +200 in x lands inside column 2 (x 200-290).
      await dragCard(tulip, 200, 0);

      expect(t.onCardDrop).toHaveBeenCalledWith({ kind: 'tableau', columnIndex: 2 });
    });

    it('drops on the foundation slot under the release point', async () => {
      const t = await setup();

      await dragCard(categoryPets, 100, -300);

      expect(t.onCardDrop).toHaveBeenCalledWith({ kind: 'foundation', slotIndex: 1 });
    });

    it('drops with null over no zone', async () => {
      const t = await setup();

      await dragCard(tulip, 900, 600);

      expect(t.onCardDrop).toHaveBeenCalledWith(null);
    });

    it('drops the capped waste top card and does not render the cards beneath the newest three', async () => {
      const state = withWaste(initializeGameState(wideLevel), 5);
      const top = state.wastePile[state.wastePile.length - 1];
      const hidden = state.wastePile.slice(0, -3);
      expect(hidden).toHaveLength(2);
      const t = await setup(state, false, wideLevel);

      // Source centre is (25, 335); +200 in x lands inside column 2 (x 200-290).
      await dragCard(top, 200, 0);

      expect(t.onCardDragStart).toHaveBeenCalledWith(top);
      expect(t.onCardDrop).toHaveBeenCalledWith({ kind: 'tableau', columnIndex: 2 });
      for (const id of hidden) {
        expect(screen.queryByTestId(`waste-card-${id}`)).toBeNull();
      }
    });
  });

  describe('while a drag is active', () => {
    it('disables all four scroll views and hides the carried card, then restores both', async () => {
      await setup(undefined, true);

      await dragCard(tulip, 20, 20, false);

      for (const id of scrollIds) {
        expect(screen.getByTestId(id).props.scrollEnabled).toBe(false);
      }
      expect(screen.getByTestId('board-scroll').props.scrollEnabled).toBe(false);
      expect(screen.getByTestId(`tableau-card-${tulip}`)).toHaveStyle({ opacity: 0 });
    });

    it('re-enables scrolling and restores the card after a rejected drop snaps back', async () => {
      mockReduced = true;
      await setup();

      await dragCard(tulip, 20, 20);
      await act(async () => {});

      expect(screen.getByTestId(`tableau-card-${tulip}`)).not.toHaveStyle({ opacity: 0 });
      for (const id of scrollIds) {
        expect(screen.getByTestId(id).props.scrollEnabled).not.toBe(false);
      }
      expect(screen.getByTestId('board-scroll').props.scrollEnabled).not.toBe(false);
    });

    it('cancels the drag when the menu opens mid-drag', async () => {
      const t = await setup(undefined, true);
      await dragCard(tulip, 20, 20, false);
      expect(screen.getByTestId('board-scroll').props.scrollEnabled).toBe(false);

      await t.openMenu();

      expect(t.onCardDragCancel).toHaveBeenCalledTimes(1);
      expect(screen.getByTestId('board-scroll').props.scrollEnabled).not.toBe(false);
      expect(screen.getByTestId(`tableau-card-${tulip}`)).not.toHaveStyle({ opacity: 0 });
    });
  });
});
