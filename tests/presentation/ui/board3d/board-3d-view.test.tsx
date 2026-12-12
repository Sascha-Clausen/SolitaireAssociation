import { AppState } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import type { CardId } from '@/domain/value-objects/card-id';
import { Board3DView, type Board3DViewProps } from '@/presentation/board3d/board-3d-view';
import { frameBoard, boardToScreen } from '@/presentation/board3d/board-camera';
import { layoutBoard } from '@/presentation/board3d/board-layout';
import { createBoardScene, type BoardScene } from '@/presentation/board3d/board-scene';
import { createGLRenderer, type GLRenderer } from '@/presentation/board3d/gl-renderer';
import { GameView, type GameViewProps } from '@/presentation/components/game-view';
import { DEFAULT_DRAG_CONFIG } from '@/presentation/drag/drag-config';
import type { Point, Rect } from '@/presentation/drag/drop-zones';
import type { GameViewModel } from '@/presentation/selectors/game-view-model';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import { boardViewModel, card, column } from '../../board3d/board-fixtures';

// The GL renderer needs a real WebGL context; these tests only need its setup to succeed or fail.
jest.mock('@/presentation/board3d/gl-renderer', () => ({
  createGLRenderer: jest.fn(),
}));
jest.mock('@/presentation/board3d/board-scene', () => {
  const actual = jest.requireActual('@/presentation/board3d/board-scene');
  return { ...actual, createBoardScene: jest.fn(actual.createBoardScene) };
});
jest.mock('expo-gl', () => {
  const { View } = jest.requireActual('react-native');
  const React = jest.requireActual('react');
  // expo-gl's GLView is native; the tests render it as a View that keeps its props.
  return { GLView: (props: object) => React.createElement(View, { ...props, testID: 'gl-view' }) };
});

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
      <GameView
        boardStyle="3d"
        viewModel={viewModel}
        showFps
        onCardPress={callbacks.onCardPress}
        onColumnPress={callbacks.onColumnPress}
        onFoundationSlotPress={callbacks.onFoundationSlotPress}
        onDraw={callbacks.onDraw}
        onRecycle={callbacks.onRecycle}
        drag={{
          onStart: callbacks.onCardDragStart,
          onDrop: callbacks.onCardDrop,
          onCancel: callbacks.onCardDragCancel,
        }}
        {...props}
      />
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

  it('lifts nothing while the screen blocks dragging', async () => {
    const callbacks = await renderBoard(boardViewModel(), { dragBlocked: true });
    const { layout, centre, cardRect } = screenPoints(boardViewModel());

    await drag(centre(cardRect('pear')), centre(layout.columns[3].rect));

    expect(callbacks.onCardDragStart).not.toHaveBeenCalled();
    expect(callbacks.onCardDrop).not.toHaveBeenCalled();
  });
});

describe('Board3DView GL setup', () => {
  afterEach(() => {
    jest.mocked(createGLRenderer).mockReset();
  });

  it('frees its renderer when it unmounts', async () => {
    const dispose = jest.fn();
    jest.mocked(createGLRenderer).mockReturnValue({
      renderer: { render: jest.fn() } as unknown as GLRenderer['renderer'],
      endFrame: jest.fn(),
      syncSize: jest.fn(),
      dispose,
    });
    const view = await renderBoardView();
    await startGL();

    await view.unmount();

    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it('reports that it cannot start when the GL setup throws', async () => {
    const onUnavailable = jest.fn();
    jest.mocked(createGLRenderer).mockImplementation(() => {
      throw new Error('GL context lost');
    });
    await renderBoardView({ onUnavailable });

    expect(await startGL()).toBeNull();

    expect(onUnavailable).toHaveBeenCalledTimes(1);
  });
});

async function renderBoardView(props: Partial<Board3DViewProps> = {}) {
  const view = await render(
    <TestSafeArea>
      <Board3DView
        viewModel={boardViewModel()}
        dragMinDistance={DEFAULT_DRAG_CONFIG.minDistance}
        dragBlocked={false}
        showFps
        {...props}
      />
    </TestSafeArea>,
  );
  await act(async () => {
    fireEvent(screen.getByTestId('board3d'), 'layout', {
      nativeEvent: { layout: { x: 0, y: 0, ...VIEWPORT } },
    });
  });
  return view;
}

/** Calls the GLView's onContextCreate; returns what it threw, so the assertion runs outside act. */
async function startGL(): Promise<unknown> {
  const glView = screen.getByTestId('gl-view');
  let thrown: unknown = null;
  await act(async () => {
    try {
      glView.props.onContextCreate(glContext());
    } catch (error) {
      thrown = error;
    }
  });
  return thrown;
}

function glContext() {
  return {
    drawingBufferWidth: VIEWPORT.width,
    drawingBufferHeight: VIEWPORT.height,
    endFrameEXP: jest.fn(),
  } as unknown as ExpoWebGLRenderingContext;
}

describe('Board3DView lifecycle', () => {
  let appStateHandlers: ((state: string) => void)[];
  const appStateHandler = (state: string) => appStateHandlers.forEach((handler) => handler(state));
  let frames: Map<number, () => void>;
  let nextFrame: number;
  let trackFrames: boolean;
  async function startBoard() {
    trackFrames = true;
    await startGL();
  }

  beforeEach(() => {
    appStateHandlers = [];
    nextFrame = 1;
    trackFrames = false;
    frames = new Map();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      appStateHandlers.push(handler as (state: string) => void);
      return { remove: jest.fn() };
    });
    jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((callback) => {
      const id = nextFrame++;
      // Only frames asked for after the GL context started are the board's own loop; Gesture
      // Handler asks for frames of its own when the view re-renders.
      const foreign = new Error().stack?.includes('react-native-gesture-handler') ?? false;
      if (trackFrames && !foreign) frames.set(id, () => callback(0));
      return id;
    });
    jest.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation((id) => {
      if (id != null) frames.delete(id);
    });
    jest.mocked(createGLRenderer).mockReturnValue({
      renderer: { render: jest.fn() } as unknown as GLRenderer['renderer'],
      endFrame: jest.fn(),
      syncSize: jest.fn(),
      dispose: jest.fn(),
    });
    jest.mocked(createBoardScene).mockClear();
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.mocked(createGLRenderer).mockReset();
  });

  const lastScene = (): BoardScene => {
    const { results } = jest.mocked(createBoardScene).mock;
    return results[results.length - 1].value;
  };

  /** Runs the frame that is waiting, if any. */
  async function runFrame() {
    const [id, run] = [...frames][0] ?? [];
    if (id === undefined || run === undefined) return false;
    frames.delete(id);
    await act(async () => run());
    return true;
  }

  const pear = () =>
    screenPoints(boardViewModel()).centre(screenPoints(boardViewModel()).cardRect('pear'));
  const column3 = () =>
    screenPoints(boardViewModel()).centre(screenPoints(boardViewModel()).layout.columns[3].rect);

  /**
   * Lifts the pear and moves it, without letting go. The Gesture Handler test util always ends
   * the gesture it fires, so this calls the pan's own callbacks.
   */
  async function liftPear() {
    const from = pear();
    const to = column3();
    const { config } = getByGestureTestId('board3d-pan') as unknown as {
      config: Record<'onActivate' | 'onUpdate', (event: object) => void>;
    };
    await act(async () => {
      config.onActivate({ ...from, translationX: 0, translationY: 0 });
      config.onUpdate({ ...to, translationX: to.x - from.x, translationY: to.y - from.y });
    });
  }

  async function dropPear() {
    const from = pear();
    const to = column3();
    await act(async () => {
      fireGestureHandler(getByGestureTestId('board3d-pan'), [
        { ...began, ...from, translationX: 0, translationY: 0 },
        { ...active, ...from, translationX: 0, translationY: 0 },
        { ...moving, ...to, translationX: to.x - from.x, translationY: to.y - from.y },
        { ...ended, ...to, translationX: to.x - from.x, translationY: to.y - from.y },
      ]);
    });
  }

  const dragProps = () => ({
    onCardDragStart: jest.fn((id: CardId) => [id] as readonly CardId[]),
    onCardDrop: jest.fn(async () => 'moved' as const),
    onCardDragCancel: jest.fn(),
    onDraggingChange: jest.fn(),
  });

  it('starts its scene even when the GL context arrives with the first layout', async () => {
    await renderBoardView();
    await startBoard();

    expect(jest.mocked(createBoardScene)).toHaveBeenCalledTimes(1);
  });

  it('stops drawing frames while the app is in the background, and resumes on return', async () => {
    await renderBoardView();
    await startBoard();
    expect(frames.size).toBe(1);

    appStateHandler('background');
    expect(frames.size).toBe(0);

    appStateHandler('active');
    expect(frames.size).toBe(1);
  });

  it('does not draw or schedule a frame when the GL context starts in the background', async () => {
    const mockRenderer: GLRenderer = {
      renderer: { render: jest.fn() } as unknown as GLRenderer['renderer'],
      endFrame: jest.fn(),
      syncSize: jest.fn(),
      dispose: jest.fn(),
    };
    jest.mocked(createGLRenderer).mockReturnValueOnce(mockRenderer);

    await renderBoardView();
    appStateHandler('background');

    await startBoard();

    expect(mockRenderer.renderer.render).not.toHaveBeenCalled();
    expect(mockRenderer.endFrame).not.toHaveBeenCalled();
    expect(frames.size).toBe(0);

    appStateHandler('active');

    expect(frames.size).toBe(1);
    await runFrame();
    expect(mockRenderer.renderer.render).toHaveBeenCalledTimes(1);
    expect(mockRenderer.endFrame).toHaveBeenCalledTimes(1);
  });

  it('keeps drawing while the frame-rate counter shows, so it reads live', async () => {
    await renderBoardView();
    await startBoard();

    await runFrame();

    expect(frames.size).toBe(1);
  });

  it('sleeps once nothing moves, and wakes when the layout changes', async () => {
    const view = await renderBoardView({ showFps: false });
    await startBoard();
    await runFrame();
    expect(frames.size).toBe(0);

    const moved = boardViewModel({
      tableauColumns: [
        column(0, [card('down', { faceUp: false, label: '' })]),
        column(1, [card('hammer'), card('apple'), card('pear')]),
        ...boardViewModel().tableauColumns.slice(2),
      ],
    });
    await view.rerender(boardElement({ viewModel: moved, showFps: false }));

    expect(frames.size).toBeGreaterThan(0);
  });

  it('wakes an idle loop and keeps ticking when showFps turns on', async () => {
    const view = await renderBoardView({ showFps: false });
    await startBoard();
    await runFrame();
    expect(frames.size).toBe(0);

    await view.rerender(boardElement({ showFps: true }));
    expect(frames.size).toBe(1);

    await runFrame();
    expect(frames.size).toBe(1);
  });

  it('lets an idle loop sleep when showFps turns off', async () => {
    const view = await renderBoardView({ showFps: true });
    await startBoard();
    await runFrame();
    expect(frames.size).toBe(1);

    await view.rerender(boardElement({ showFps: false }));
    await runFrame();

    expect(frames.size).toBe(0);
  });

  it('does not spin the render loop when the scene is unavailable and showFps is false', async () => {
    await renderBoardView({ showFps: false });
    await startBoard();
    await runFrame();
    expect(frames.size).toBe(0);

    jest.mocked(createGLRenderer).mockImplementationOnce(() => {
      throw new Error('GL context lost');
    });
    await startGL();

    appStateHandler('active');
    await runFrame();

    expect(frames.size).toBe(0);
  });

  it('cancels the prior frame and disposes the prior renderer on context restart', async () => {
    const firstRenderer: GLRenderer = {
      renderer: { render: jest.fn() } as unknown as GLRenderer['renderer'],
      endFrame: jest.fn(),
      syncSize: jest.fn(),
      dispose: jest.fn(),
    };
    const secondRenderer: GLRenderer = {
      renderer: { render: jest.fn() } as unknown as GLRenderer['renderer'],
      endFrame: jest.fn(),
      syncSize: jest.fn(),
      dispose: jest.fn(),
    };
    jest
      .mocked(createGLRenderer)
      .mockReturnValueOnce(firstRenderer)
      .mockReturnValueOnce(secondRenderer);

    await renderBoardView();
    await startBoard();
    const firstScene = lastScene();
    const disposeFirstScene = jest.spyOn(firstScene, 'dispose');
    expect(frames.size).toBe(1);
    const [firstFrameId] = [...frames.keys()];

    await startGL();

    expect(firstRenderer.dispose).toHaveBeenCalledTimes(1);
    expect(disposeFirstScene).toHaveBeenCalledTimes(1);
    expect(secondRenderer.dispose).not.toHaveBeenCalled();
    expect(frames.has(firstFrameId)).toBe(false);
    expect(frames.size).toBe(1);

    await runFrame();

    expect(firstRenderer.endFrame).toHaveBeenCalledTimes(1);
    expect(secondRenderer.endFrame).toHaveBeenCalledTimes(2);
    expect(frames.size).toBe(1);
  });

  it('cancels a drag in progress when the app goes to the background', async () => {
    const callbacks = dragProps();
    await renderBoardView(callbacks);
    await startBoard();
    await liftPear();
    expect(callbacks.onDraggingChange).toHaveBeenLastCalledWith(true);

    await act(async () => appStateHandler('background'));

    expect(callbacks.onDraggingChange).toHaveBeenLastCalledWith(false);
    expect(callbacks.onCardDragCancel).toHaveBeenCalledTimes(1);
  });

  it('cancels a drag in progress when a menu or dialog opens', async () => {
    const callbacks = dragProps();
    const view = await renderBoardView(callbacks);
    await startBoard();
    await liftPear();

    await view.rerender(boardElement({ ...callbacks, dragBlocked: true }));

    expect(callbacks.onDraggingChange).toHaveBeenLastCalledWith(false);
    expect(callbacks.onCardDragCancel).toHaveBeenCalledTimes(1);
  });

  it('cancels a drag in progress when the drag reset key changes', async () => {
    const callbacks = dragProps();
    const view = await renderBoardView({ ...callbacks, dragResetKey: 'level-1' });
    await startBoard();
    await liftPear();

    await view.rerender(boardElement({ ...callbacks, dragResetKey: 'level-2' }));

    expect(callbacks.onDraggingChange).toHaveBeenLastCalledWith(false);
    expect(callbacks.onCardDragCancel).toHaveBeenCalledTimes(1);
  });

  it('ignores taps while a menu or dialog is open', async () => {
    const onCardPress = jest.fn();
    const onDraw = jest.fn();
    await renderBoardView({ dragBlocked: true, onCardPress, onDraw });

    await tap(pear());

    expect(onCardPress).not.toHaveBeenCalled();
    expect(onDraw).not.toHaveBeenCalled();
  });

  describe('dropping a card', () => {
    const moved = boardViewModel({
      tableauColumns: [
        column(0, [card('down', { faceUp: false, label: '' })]),
        column(1, [card('hammer'), card('apple'), card('pear')]),
        ...boardViewModel().tableauColumns.slice(2),
      ],
    });

    it('keeps the cards in hand until the scene shows the move, then lets them fly there', async () => {
      const callbacks = dragProps();
      const view = await renderBoardView(callbacks);
      await startBoard();
      const scene = lastScene();
      const release = jest.spyOn(scene, 'release');
      const sync = jest.spyOn(scene, 'sync');

      await dropPear();
      expect(release).not.toHaveBeenCalled();

      await view.rerender(boardElement({ ...callbacks, viewModel: moved }));

      expect(release).toHaveBeenCalledTimes(1);
      expect(sync.mock.invocationCallOrder[0]).toBeLessThan(release.mock.invocationCallOrder[0]);
    });

    it('sends the cards back at once when the drop does not move them', async () => {
      const callbacks = { ...dragProps(), onCardDrop: jest.fn(async () => 'rejected' as const) };
      await renderBoardView(callbacks);
      await startBoard();
      const release = jest.spyOn(lastScene(), 'release');

      await dropPear();

      expect(release).toHaveBeenCalledTimes(1);
    });

    it('releases the cards and wakes the loop when onCardDrop rejects', async () => {
      const callbacks = {
        ...dragProps(),
        onCardDrop: jest.fn(async () => {
          throw new Error('drop failed');
        }),
      };
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      await renderBoardView({ ...callbacks, showFps: false });
      await startBoard();
      await runFrame();
      expect(frames.size).toBe(0);
      const release = jest.spyOn(lastScene(), 'release');

      await dropPear();

      expect(release).toHaveBeenCalledTimes(1);
      expect(frames.size).toBe(1);
      expect(warn).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({ message: 'drop failed' }),
      );
    });
  });
});

function boardElement(props: Partial<Board3DViewProps> = {}) {
  return (
    <TestSafeArea>
      <Board3DView
        viewModel={boardViewModel()}
        dragMinDistance={DEFAULT_DRAG_CONFIG.minDistance}
        dragBlocked={false}
        showFps
        {...props}
      />
    </TestSafeArea>
  );
}
