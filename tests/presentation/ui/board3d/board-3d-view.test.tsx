import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import type { CardId } from '@/domain/value-objects/card-id';
import { frameBoard, boardToScreen } from '@/presentation/board3d/board-camera';
import { layoutBoard } from '@/presentation/board3d/board-layout';
import { GameView, type GameViewProps } from '@/presentation/components/game-view';
import type { Point, Rect } from '@/presentation/drag/drop-zones';
import type { GameViewModel } from '@/presentation/selectors/game-view-model';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import { boardViewModel } from '../../board3d/board-fixtures';

const VIEWPORT = { width: 390, height: 600 };

const began = { oldState: 0, state: 2 } as const;
const active = { oldState: 2, state: 4 } as const;
const moving = { oldState: 4, state: 4 } as const;
const ended = { oldState: 4, state: 5 } as const;

function screenPoints(viewModel: GameViewModel) {
  const layout = layoutBoard(viewModel, VIEWPORT.width);
  const view = frameBoard(VIEWPORT, { width: layout.width, height: layout.height });
  const centre = (rect: Rect): Point =>
    boardToScreen({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, view);
  const cardRect = (id: string) => {
    const placement = layout.cards.find((candidate) => candidate.card.id === id);
    if (!placement) throw new Error(id);
    return placement.rect;
  };
  return { layout, centre, cardRect };
}

async function renderBoard(
  viewModel: GameViewModel = boardViewModel(),
  props: Partial<GameViewProps> = {},
) {
  const callbacks = {
    onCardPress: jest.fn(),
    onColumnPress: jest.fn(),
    onFoundationSlotPress: jest.fn(),
    onDraw: jest.fn(),
    onRecycle: jest.fn(),
    onCardDragStart: jest.fn((cardId: CardId) => [cardId] as readonly CardId[]),
    onCardDrop: jest.fn(async () => 'moved' as const),
    onCardDragCancel: jest.fn(),
  };
  await render(
    <TestSafeArea>
      <GameView boardStyle="3d" viewModel={viewModel} {...callbacks} {...props} />
    </TestSafeArea>,
  );
  await act(async () => {
    fireEvent(screen.getByTestId('board3d'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, ...VIEWPORT } },
    });
  });
  return callbacks;
}

async function tap(point: Point) {
  await act(async () => {
    fireGestureHandler(getByGestureTestId('board3d-tap'), [
      { ...began, ...point },
      { ...active, ...point },
      { ...ended, ...point },
    ]);
  });
}

async function drag(from: Point, to: Point) {
  const move = { translationX: to.x - from.x, translationY: to.y - from.y };
  await act(async () => {
    fireGestureHandler(getByGestureTestId('board3d-pan'), [
      { ...began, ...from, translationX: 0, translationY: 0 },
      { ...active, ...from, translationX: 0, translationY: 0 },
      { ...moving, ...to, ...move },
      { ...ended, ...to, ...move },
    ]);
  });
}

describe('GameView with the 3D board', () => {
  it('shows the 3D board in place of the classic board, under the same header', async () => {
    await renderBoard();

    expect(screen.getByTestId('board3d')).toBeTruthy();
    expect(screen.queryByTestId('board-scroll')).toBeNull();
    expect(screen.queryByTestId('pile-row')).toBeNull();
    expect(screen.getByText('Level')).toBeTruthy();
  });

  it('shows a frame-rate counter in a development build', async () => {
    await renderBoard();
    expect(screen.getByTestId('board3d-fps')).toBeTruthy();
  });

  it('presses the card, column, slot or draw pile under a tap', async () => {
    const callbacks = await renderBoard();
    const { layout, centre, cardRect } = screenPoints(boardViewModel());

    await tap(centre(cardRect('pear')));
    expect(callbacks.onCardPress).toHaveBeenCalledWith('pear');

    await tap(centre(layout.columns[3].rect));
    expect(callbacks.onColumnPress).toHaveBeenCalledWith(3);

    await tap(centre(layout.slots[1].rect));
    expect(callbacks.onFoundationSlotPress).toHaveBeenCalledWith(1);

    await tap(centre(layout.drawPile.rect));
    expect(callbacks.onDraw).toHaveBeenCalledTimes(1);
    expect(callbacks.onRecycle).not.toHaveBeenCalled();
  });

  it('recycles from the empty draw pile when it can', async () => {
    const viewModel = boardViewModel({
      drawPile: { remainingCount: 0, canDraw: false, canRecycle: true },
    });
    const callbacks = await renderBoard(viewModel);

    await tap(screenPoints(viewModel).centre(screenPoints(viewModel).layout.drawPile.rect));

    expect(callbacks.onRecycle).toHaveBeenCalledTimes(1);
    expect(callbacks.onDraw).not.toHaveBeenCalled();
  });

  it('drags a card onto the column under its centre', async () => {
    const callbacks = await renderBoard();
    const { layout, centre, cardRect } = screenPoints(boardViewModel());

    await drag(centre(cardRect('pear')), centre(layout.columns[3].rect));

    expect(callbacks.onCardDragStart).toHaveBeenCalledWith('pear');
    expect(callbacks.onCardDrop).toHaveBeenCalledWith({ kind: 'tableau', columnIndex: 3 });
  });

  it('drops on no target when released between piles', async () => {
    const callbacks = await renderBoard();
    const { centre, cardRect } = screenPoints(boardViewModel());

    await drag(centre(cardRect('pear')), { x: 4, y: 4 });

    expect(callbacks.onCardDrop).toHaveBeenCalledWith(null);
  });

  it('lifts nothing while the menu is open', async () => {
    const callbacks = await renderBoard(boardViewModel(), { menuVisible: true });
    const { layout, centre, cardRect } = screenPoints(boardViewModel());

    await drag(centre(cardRect('pear')), centre(layout.columns[3].rect));

    expect(callbacks.onCardDragStart).not.toHaveBeenCalled();
    expect(callbacks.onCardDrop).not.toHaveBeenCalled();
  });
});
