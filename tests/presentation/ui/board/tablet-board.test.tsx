import { act, render, screen } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';
import { initializeGameState } from '@/domain/services/game-initializer';
import type { CardId } from '@/domain/value-objects/card-id';
import { GameView } from '@/presentation/components/game-view';
import { TableauStripProvider } from '@/presentation/components/tableau-strip-context';
import { DragProvider, useDrag } from '@/presentation/drag/drag-context';
import { DragLayer } from '@/presentation/drag/drag-layer';
import { calculateBoardLayout } from '@/presentation/layout/board-layout';
import { selectGameViewModel } from '@/presentation/selectors/game-view-model';
import type { CardViewModel } from '@/presentation/selectors/game-view-model';
import { createValidLevel } from '@tests/support/fixtures/levels';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const WIDTH = 800;
const HEIGHT = 1280;
const INSETS = { top: 24, bottom: 48, left: 0, right: 0 };

const flat = (testID: string) => StyleSheet.flatten(screen.getByTestId(testID).props.style);
const contentOf = (testID: string) =>
  StyleSheet.flatten(screen.getByTestId(testID).props.contentContainerStyle);

describe('the board on a tablet', () => {
  const initial = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  beforeEach(() => {
    const size = { width: WIDTH, height: HEIGHT, scale: 2, fontScale: 1.3 };
    Dimensions.set({ window: size, screen: size });
  });
  afterEach(() => {
    Dimensions.set(initial);
  });

  it('gives the piles, the foundation and the tableau the sizes of one layout', async () => {
    const level = createValidLevel();
    const viewModel = selectGameViewModel(initializeGameState(level), level, { selection: null });
    const layout = calculateBoardLayout({
      windowWidth: WIDTH,
      windowHeight: HEIGHT,
      reservedHeight: INSETS.top + INSETS.bottom,
      columnCount: viewModel.tableauColumns.length,
      slotCount: viewModel.foundationSlots.length,
    });

    await render(
      <TestSafeArea
        metrics={{ frame: { x: 0, y: 0, width: WIDTH, height: HEIGHT }, insets: INSETS }}
      >
        <GameView viewModel={viewModel} />
      </TestSafeArea>,
    );

    expect(layout.cardSize.width).toBeGreaterThan(104);
    expect(flat('draw-pile-button')).toMatchObject(layout.cardSize);
    expect(flat('foundation-slot-0')).toMatchObject(layout.cardSize);
    expect(flat('tableau-column-0').width).toBe(layout.cardSize.width);
    expect(flat('pile-row').paddingHorizontal).toBe(layout.sidePadding);
    expect(contentOf('board-scroll').paddingHorizontal).toBe(layout.sidePadding);
    expect(flat('foundation').marginHorizontal).toBe(-layout.sidePadding);
    expect(contentOf('foundation-scroll')).toMatchObject({
      gap: layout.foundation.gap,
      paddingHorizontal: layout.foundation.edge,
    });
    expect(contentOf('tableau-scroll').gap).toBe(layout.columnGap);
  });

  it('lifts and lands a dragged card by the widened strips', async () => {
    const STRIP = 60;
    let drag!: ReturnType<typeof useDrag>;
    function Probe() {
      drag = useDrag();
      return null;
    }
    const cards = ['a', 'b'].map((id): CardViewModel => ({
      id: id as CardId,
      kind: 'word',
      label: id,
      faceUp: true,
      selected: false,
      draggable: true,
      dragStackCardIds: [],
    }));
    const sourceRef = { current: null };
    await render(
      <TableauStripProvider height={STRIP}>
        <DragProvider
          onDragStart={(id) => [id]}
          onDrop={async () => 'rejected' as const}
          measure={async (ref) =>
            ref === sourceRef
              ? { x: 100, y: 500, width: 106, height: 148 }
              : { x: 0, y: 0, width: WIDTH, height: HEIGHT }
          }
        >
          <Probe />
          <DragLayer />
        </DragProvider>
      </TableauStripProvider>,
    );

    await act(async () => {
      drag.startDrag({ cards, grabIndex: 1, sourceRef, cardWidth: 106, cardHeight: 148 });
    });

    expect(screen.getByTestId('drag-ghost')).toHaveAnimatedStyle({ top: 500 - STRIP });
    expect(flat('drag-ghost-card-b').marginTop).toBe(STRIP - 148);
  });
});
