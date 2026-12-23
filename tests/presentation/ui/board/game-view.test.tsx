import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen, userEvent, within } from '@testing-library/react-native';
import type { ExpoWebGLRenderingContext } from 'expo-gl';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { unsafeCardId } from '@/domain/value-objects/card-id';
import { useDrag, type DragContextValue } from '@/presentation/drag/drag-context';
import { createGLRenderer } from '@/presentation/board3d/gl-renderer';
import { GameView } from '@/presentation/components/game-view';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import { en } from '@/presentation/i18n/strings-en';
import type { TablePhase } from '@/presentation/models/table-motion';
import { selectGameViewModel } from '@/presentation/selectors/game-view-model';
import { locateSelection } from '@/presentation/models/selection';
import { DEFAULT_THEME } from '@/presentation/themes';
import { createBloomFixture } from '@tests/support/fixtures/engine';

const { colors } = DEFAULT_THEME;

// The 3D board's GL renderer needs a real WebGL context; this file only needs its setup to fail.
jest.mock('@/presentation/board3d/gl-renderer', () => ({
  createGLRenderer: jest.fn(),
}));
jest.mock('expo-gl', () => {
  const { View } = jest.requireActual('react-native');
  const React = jest.requireActual('react');
  // expo-gl's GLView is native; the tests render it as a View that keeps its props.
  return { GLView: (props: object) => React.createElement(View, { ...props, testID: 'gl-view' }) };
});

function glContext() {
  return {
    drawingBufferWidth: 390,
    drawingBufferHeight: 600,
    endFrameEXP: jest.fn(),
  } as unknown as ExpoWebGLRenderingContext;
}

async function loadLevel() {
  return createBloomFixture();
}

/** Flattened style of the nearest ancestor that carries a margin: the waste card's fan wrapper. */
function wrapperMarginStyle(cardNode: ReturnType<typeof screen.getByTestId>) {
  let node: ReturnType<typeof screen.getByTestId> | null = cardNode;
  while (node) {
    const style = StyleSheet.flatten(node.props.style);
    if (style && ('marginLeft' in style || 'marginRight' in style)) {
      return style;
    }
    node = node.parent;
  }
  throw new Error('No margin wrapper found above the card');
}

function apply(state: GameState, action: GameAction): GameState {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    throw new Error(`Fixture action was rejected: ${validation.rejection.message}`);
  }
  return gameReducer(state, validation.action).state;
}

describe('GameView', () => {
  it('renders every tableau column', async () => {
    const { level, state } = await loadLevel();
    const viewModel = selectGameViewModel(state, level);

    await render(<GameView viewModel={viewModel} />);

    expect(screen.getByText(level.name)).toBeTruthy();
    expect(screen.getAllByTestId(/^tableau-column-/)).toHaveLength(viewModel.tableauColumns.length);
    expect(screen.getAllByTestId(/^foundation-slot-/)).toHaveLength(3);
  });

  it('renders no board while the board style is not known yet', async () => {
    const { level, state } = await loadLevel();
    const viewModel = selectGameViewModel(state, level);

    await render(<GameView viewModel={viewModel} boardStyle={null} />);

    expect(screen.queryByTestId('board3d')).toBeNull();
    expect(screen.queryByTestId('board-scroll')).toBeNull();
  });

  it('applies the selection style to the selected card', async () => {
    const { level, state } = await loadLevel();
    const selected = unsafeCardId('category-flowers');
    const viewModel = selectGameViewModel(state, level, {
      selection: locateSelection(state, selected),
    });

    await render(<GameView viewModel={viewModel} />);

    expect(screen.getByTestId(`tableau-card-${selected}`)).toHaveStyle({
      borderColor: colors.selection,
      borderWidth: 3,
    });
  });

  it('shows association feedback as a floating hint that ignores touches', async () => {
    const { level, state } = await loadLevel();
    const viewModel = selectGameViewModel(state, level);

    await render(
      <GameView viewModel={viewModel} feedback={{ message: 'Rose does not belong to Pets.' }} />,
    );

    const banner = screen.getByTestId('feedback-banner');
    expect(screen.getByText('Rose does not belong to Pets.')).toBeTruthy();
    const style = StyleSheet.flatten(banner.props.style);
    expect(style).toMatchObject({
      position: 'absolute',
      left: 0,
      right: 0,
      alignItems: 'center',
    });
    expect(style.bottom).toEqual(expect.any(Number));
    expect(banner).toHaveProp('pointerEvents', 'none');
  });

  it('centers the feedback pill and sizes it to its text', async () => {
    const { level, state } = await loadLevel();
    const viewModel = selectGameViewModel(state, level);
    const message = 'Rose does not belong to Pets.';

    await render(<GameView viewModel={viewModel} feedback={{ message }} />);

    const banner = screen.getByTestId('feedback-banner');
    const pill = within(banner).getByTestId('feedback-pill');
    expect(within(pill).getByText(message)).toBeTruthy();
    const pillStyle = StyleSheet.flatten(pill.props.style);
    expect(pillStyle.left).toBeUndefined();
    expect(pillStyle.right).toBeUndefined();
    expect(pillStyle.width).toBeUndefined();
    expect(pillStyle.maxWidth).toEqual(expect.any(Number));
  });

  it('forwards taps from the header, draw pile, and tableau cards', async () => {
    const user = userEvent.setup();
    const onMenuPress = jest.fn();
    const onDraw = jest.fn();
    const onCardPress = jest.fn();
    const { level, state } = await loadLevel();
    const viewModel = selectGameViewModel(state, level);
    const firstColumnCards = viewModel.tableauColumns[0].cards;
    const firstCard = firstColumnCards[firstColumnCards.length - 1];
    expect(firstCard.faceUp).toBe(true);

    await render(
      <GameView
        viewModel={viewModel}
        onMenuPress={onMenuPress}
        onDraw={onDraw}
        onCardPress={onCardPress}
      />,
    );

    await user.press(screen.getByTestId('game-menu-button'));
    expect(onMenuPress).toHaveBeenCalledTimes(1);

    await user.press(screen.getByTestId('draw-pile-button'));
    expect(onDraw).toHaveBeenCalledTimes(1);

    await user.press(screen.getByTestId(`tableau-card-${firstCard.id}`));
    expect(onCardPress).toHaveBeenCalledWith(firstCard.id);
  });

  it('does not enable draw or recycle after completion', async () => {
    const { level, state } = await loadLevel();
    const completed: GameState = { ...state, status: GAME_STATUS.LEVEL_COMPLETED };
    const viewModel = selectGameViewModel(completed, level);

    await render(<GameView viewModel={viewModel} />);

    expect(viewModel.drawPile.canDraw).toBe(false);
    expect(viewModel.drawPile.canRecycle).toBe(false);
  });

  describe('pile row', () => {
    it('places the waste pile before the draw pile in a row above the board scroll', async () => {
      const { level, state } = await loadLevel();
      const viewModel = selectGameViewModel(state, level);

      await render(<GameView viewModel={viewModel} />);

      const pileRow = screen.getByTestId('pile-row');
      const pileIds = within(pileRow)
        .getAllByTestId(/^(waste|draw)-pile$/)
        .map((node) => node.props.testID);
      expect(pileIds).toEqual(['waste-pile', 'draw-pile']);
    });

    it('right-aligns the pile row', async () => {
      const { level, state } = await loadLevel();
      const viewModel = selectGameViewModel(state, level);

      await render(<GameView viewModel={viewModel} />);

      expect(screen.getByTestId('pile-row')).toHaveStyle({ justifyContent: 'flex-end' });
    });

    it('keeps the pile row outside the scrolling board', async () => {
      const { level, state } = await loadLevel();
      const viewModel = selectGameViewModel(state, level);

      await render(<GameView viewModel={viewModel} />);

      const board = screen.getByTestId('board-scroll');
      expect(within(board).queryByTestId('pile-row')).toBeNull();
      expect(within(board).queryByTestId('draw-pile')).toBeNull();
    });

    it('fans the waste out to the left so the newest card is leftmost', async () => {
      const { level, state } = await loadLevel();
      const drawn = apply(apply(state, { type: 'DRAW_CARD' }), { type: 'DRAW_CARD' });
      const viewModel = selectGameViewModel(drawn, level);
      const [, secondCard] = viewModel.wastePile.cards;
      expect(secondCard).toBeDefined();

      await render(<GameView viewModel={viewModel} />);

      const wasteRow = screen.getByTestId('waste-row');
      const rowStyle = StyleSheet.flatten(wasteRow.props.style);
      expect(rowStyle).toMatchObject({ flexDirection: 'row-reverse' });
      expect(rowStyle).not.toHaveProperty('justifyContent', 'flex-end');
      expect(screen.queryByTestId('waste-scroll')).toBeNull();

      const wrapper = wrapperMarginStyle(screen.getByTestId(`waste-card-${secondCard.id}`));
      expect(wrapper.marginRight).toBeLessThan(0);
      expect(wrapper.marginLeft ?? 0).toBeGreaterThanOrEqual(0);
    });

    it('shows only the newest three waste cards in a plain row with no scroll view', async () => {
      const { level, state } = await loadLevel();
      let drawn = state;
      for (let i = 0; i < 5; i += 1) {
        drawn = apply(drawn, { type: 'DRAW_CARD' });
      }
      const viewModel = selectGameViewModel(drawn, level);

      await render(<GameView viewModel={viewModel} onCardPress={jest.fn()} />);

      const newestThree = drawn.wastePile.slice(-3);
      const [oldestShown, middle, top] = newestThree;
      const rendered = within(screen.getByTestId('waste-row')).getAllByTestId(/^waste-card-/);
      expect(rendered.map((node) => node.props.testID)).toEqual(
        newestThree.map((id) => `waste-card-${id}`),
      );
      expect(screen.queryByTestId('waste-scroll')).toBeNull();
      const labels = viewModel.wastePile.cards.map((card) => card.label);
      const texts = within(screen.getByTestId('waste-pile'))
        .queryAllByText(/./)
        .map((node) => node.props.children);
      expect(texts.length).toBeGreaterThan(0);
      expect(texts.every((text) => labels.includes(text))).toBe(true);

      expect(screen.getByTestId(`waste-card-${top}`)).toBeEnabled();
      expect(screen.getByTestId(`waste-card-${middle}`)).toBeDisabled();
      expect(screen.getByTestId(`waste-card-${oldestShown}`)).toBeDisabled();
    });
  });

  it('shows the classic board when the 3D board cannot start', async () => {
    const { level, state } = await loadLevel();
    const viewModel = selectGameViewModel(state, level);
    jest.mocked(createGLRenderer).mockImplementationOnce(() => {
      throw new Error('GL context lost');
    });

    await render(
      <TestSafeArea>
        <GameView viewModel={viewModel} boardStyle="3d" />
      </TestSafeArea>,
    );
    await act(async () => {
      fireEvent(screen.getByTestId('board3d'), 'layout', {
        nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 600 } },
      });
    });
    const glView = screen.getByTestId('gl-view');
    let thrown: unknown = null;
    await act(async () => {
      try {
        glView.props.onContextCreate(glContext());
      } catch (error) {
        thrown = error;
      }
    });
    expect(thrown).toBeNull();

    expect(screen.getByTestId('board-scroll')).toBeTruthy();
    expect(screen.queryByTestId('board3d')).toBeNull();
  });
});

describe('GameView before a deal', () => {
  it.each(['covered', 'shuffling'] as const)(
    'scrolls to the top in `%s`, before the deal measures the cards',
    async (hidden) => {
      const { level, state } = await loadLevel();
      const viewModel = selectGameViewModel(state, level, { strings: en });
      // Without a `DragProvider` every caller reads the same context, and so the board's scroll view.
      let board: DragContextValue['boardClipRef'] | null = null;
      const Probe = () => {
        board = useDrag().boardClipRef;
        return null;
      };
      const view = (phase: TablePhase) => (
        <TestSafeArea>
          <Probe />
          <GameView viewModel={viewModel} motion={{ phase, onDealt: () => undefined }} />
        </TestSafeArea>
      );
      const { rerender } = await render(view('fading'));
      const scrollTo = jest.fn();
      Object.assign(board!.current!, { scrollTo });

      await rerender(view(hidden));

      expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: false });
    },
  );
});
