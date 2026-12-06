import { act, render, renderHook, screen } from '@testing-library/react-native';
import { createRef, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import { initializeGameState } from '@/domain/services/game-initializer';
import type { CardId } from '@/domain/value-objects/card-id';
import { GameView } from '@/presentation/components/game-view';
import { DragProvider, useDrag, type ViewRef } from '@/presentation/drag/drag-context';
import type { Rect } from '@/presentation/drag/drop-zones';
import type { DropResult } from '@/presentation/hooks/use-game';
import type { Destination } from '@/presentation/models/destination';
import {
  selectGameViewModel,
  type CardViewModel,
  type GameViewModel,
} from '@/presentation/selectors/game-view-model';
import { TEST_CARD_IDS, createValidLevel } from '@tests/support/fixtures/levels';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.mock('@/presentation/hooks/use-reduced-motion', () => ({
  useReducedMotion: () => false,
}));

const CARD_A = 'card-a' as CardId;
const CARD_B = 'card-b' as CardId;
const OTHER = 'other' as CardId;

describe('DragProvider landed cards', () => {
  const SOURCE: Rect = { x: 100, y: 100, width: 50, height: 70 };

  const card = (id: CardId): CardViewModel => ({
    id,
    kind: 'word',
    label: id,
    faceUp: true,
    selected: false,
    draggable: true,
    dragStackCardIds: [id],
  });

  function setup(results: readonly DropResult[]) {
    const queue = [...results];
    const sourceRef = createRef<ViewRef['current']>();
    const onDragStart = jest.fn((_id: CardId) => [CARD_A, CARD_B] as readonly CardId[]);
    const onDrop = jest.fn(async (_d: Destination | null) => queue.shift() ?? 'moved');
    const measure = jest.fn(async (ref: ViewRef) => (ref === sourceRef ? SOURCE : null));
    const wrapper = ({ children }: { children: ReactNode }) => (
      <TestSafeArea>
        <DragProvider onDragStart={onDragStart} onDrop={onDrop} measure={measure}>
          {children}
        </DragProvider>
      </TestSafeArea>
    );
    const input = { cards: [card(CARD_A), card(CARD_B)], sourceRef, cardWidth: 50, cardHeight: 70 };
    return { wrapper, input };
  }

  it('marks the carried cards as landed after a moved drop, and no others', async () => {
    const t = setup(['moved']);
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    await act(async () => {
      result.current.startDrag(t.input);
    });
    expect(result.current.isLanded(CARD_A)).toBe(false);

    await act(async () => {
      await result.current.finishDrag({ x: 0, y: 0 });
    });

    expect(result.current.isLanded(CARD_A)).toBe(true);
    expect(result.current.isLanded(CARD_B)).toBe(true);
    expect(result.current.isLanded(OTHER)).toBe(false);
  });

  it('clears the landed cards when the next drag starts', async () => {
    const t = setup(['moved', 'rejected']);
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    await act(async () => {
      result.current.startDrag(t.input);
    });
    await act(async () => {
      await result.current.finishDrag({ x: 0, y: 0 });
    });
    expect(result.current.isLanded(CARD_A)).toBe(true);

    await act(async () => {
      result.current.startDrag(t.input);
    });

    expect(result.current.isLanded(CARD_A)).toBe(false);
    expect(result.current.isLanded(CARD_B)).toBe(false);
  });

  it.each(['incorrect', 'rejected', 'cancelled'] as const)(
    'does not mark cards as landed after a %s drop',
    async (dropResult) => {
      const t = setup([dropResult]);
      const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
      await act(async () => {
        result.current.startDrag(t.input);
      });

      await act(async () => {
        await result.current.finishDrag({ x: 0, y: 0 });
      });
      expect(result.current.isLanded(CARD_A)).toBe(false);
      expect(result.current.isLanded(CARD_B)).toBe(false);

      await act(async () => result.current.endReturn());
      expect(result.current.isLanded(CARD_A)).toBe(false);
    },
  );

  it('does not mark cards as landed after cancelDrag', async () => {
    const t = setup([]);
    const { result } = await renderHook(() => useDrag(), { wrapper: t.wrapper });
    await act(async () => {
      result.current.startDrag(t.input);
    });

    await act(async () => result.current.cancelDrag());

    expect(result.current.isLanded(CARD_A)).toBe(false);
  });
});

describe('GameView landed cards', () => {
  const level = createValidLevel();
  const { tulip, categoryPets, categoryFlowers, cat } = TEST_CARD_IDS;

  const SOURCE_RECT: Rect = { x: 0, y: 300, width: 50, height: 70 };
  const BOARD_RECT: Rect = { x: 0, y: 0, width: 1000, height: 1000 };

  const rectFor = (testID: string | undefined): Rect | null => {
    if (testID === 'foundation-scroll') return { x: 0, y: 0, width: 1000, height: 150 };
    if (testID === 'tableau-scroll') return { x: 0, y: 200, width: 1000, height: 600 };
    const slot = /^foundation-slot-(\d+)$/.exec(testID ?? '');
    if (slot) return { x: Number(slot[1]) * 100, y: 0, width: 90, height: 100 };
    const column = /^tableau-column-(\d+)$/.exec(testID ?? '');
    if (column) return { x: Number(column[1]) * 100, y: 300, width: 90, height: 200 };
    return null;
  };

  const dragMeasure = async (ref: ViewRef): Promise<Rect | null> => {
    const node = ref.current as unknown as { props?: { testID?: string; collapsable?: boolean } };
    const known = rectFor(node?.props?.testID);
    if (known) return known;
    return node?.props?.collapsable === false ? SOURCE_RECT : BOARD_RECT;
  };

  /** The opacity of the CardEnter wrapper: the nearest ancestor of the card with an opacity. */
  const enterOpacity = (id: CardId): number | undefined => {
    let node = screen.getByTestId(`tableau-card-${id}`).parent;
    while (node) {
      const opacity = StyleSheet.flatten(node.props.style)?.opacity;
      if (typeof opacity === 'number') return opacity;
      node = node.parent;
    }
    return undefined;
  };

  /** Moves `tulip` from column 0 to column 2 and `categoryPets` from column 1 to column 0. */
  const afterMoves = (viewModel: GameViewModel): GameViewModel => {
    const [col0, col1, col2] = viewModel.tableauColumns;
    const tulipCard = col0.cards.find((c) => c.id === tulip)!;
    const petsCard = col1.cards.find((c) => c.id === categoryPets)!;
    const column = (base: typeof col0, cards: readonly CardViewModel[]) => ({
      ...base,
      cards,
      isEmpty: cards.length === 0,
      topCardId: cards.length === 0 ? null : cards[cards.length - 1].id,
    });
    return {
      ...viewModel,
      tableauColumns: [
        column(col0, [...col0.cards.filter((c) => c.id !== tulip), petsCard]),
        column(col1, []),
        column(col2, [...col2.cards, tulipCard]),
      ],
    };
  };

  const lift = { oldState: 0, state: 2 } as const;
  const activate = { oldState: 2, state: 4 } as const;

  it('mounts a landed card at full opacity at once, while another new card still fades in', async () => {
    const viewModel = selectGameViewModel(initializeGameState(level), level);
    const onCardDragStart = jest.fn((id: CardId) => [id] as readonly CardId[] | null);
    const onCardDrop = jest.fn(async (_d: Destination | null) => 'moved' as const);
    const ui = (vm: GameViewModel) => (
      <TestSafeArea>
        <GameView
          viewModel={vm}
          onCardDragStart={onCardDragStart}
          onCardDrop={onCardDrop}
          dragMeasure={dragMeasure}
        />
      </TestSafeArea>
    );
    const { rerender } = await render(ui(viewModel));

    // Source centre is (25, 335); +200 in x lands inside column 2.
    await act(async () => {
      fireGestureHandler(getByGestureTestId(`drag-card-${tulip}`), [
        lift,
        activate,
        { oldState: 4, state: 4, translationX: 200, translationY: 0 },
        { oldState: 4, state: 5, translationX: 200, translationY: 0 },
      ]);
    });
    expect(onCardDrop).toHaveBeenCalledWith({ kind: 'tableau', columnIndex: 2 });

    await rerender(ui(afterMoves(viewModel)));

    // Both cards remounted in a new column; only the one that was not dragged fades in.
    expect(screen.getByTestId(`tableau-card-${tulip}`)).toBeTruthy();
    expect(screen.getByTestId(`tableau-card-${categoryPets}`)).toBeTruthy();
    expect(enterOpacity(tulip)).toBe(1);
    expect(enterOpacity(categoryPets)).toBeLessThan(1);
    // Cards that stayed put never replay the animation.
    expect(screen.getByTestId(`tableau-card-${categoryFlowers}`)).toBeTruthy();
    expect(screen.getByTestId(`tableau-card-${cat}`)).toBeTruthy();
  });
});
