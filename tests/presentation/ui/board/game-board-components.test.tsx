import { StyleSheet } from 'react-native';
import { render, screen, userEvent, within } from '@testing-library/react-native';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { DrawPile } from '@/presentation/components/draw-pile';
import { FeedbackBanner } from '@/presentation/components/feedback-banner';
import { Foundation } from '@/presentation/components/foundation';
import { GameHeader } from '@/presentation/components/game-header';
import { WastePile } from '@/presentation/components/waste-pile';
import { selectGameViewModel } from '@/presentation/selectors/game-view-model';
import { unsafeCardId } from '@/domain/value-objects/card-id';
import { createBloomFixture } from '@tests/support/fixtures/engine';

async function loadLevel() {
  return createBloomFixture();
}

function apply(state: GameState, action: GameAction): GameState {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    throw new Error(`Fixture action was rejected: ${validation.rejection.message}`);
  }
  return gameReducer(state, validation.action).state;
}

async function activeFlowersViewModel() {
  const { level, state } = await loadLevel();
  const activated = apply(state, {
    type: 'ACTIVATE_CATEGORY',
    cardId: unsafeCardId('category-flowers'),
    slotIndex: 0,
  });
  const assigned = apply(activated, {
    type: 'ASSIGN_WORD',
    cardId: unsafeCardId('word-flowers-rose'),
    slotIndex: 0,
  });
  return selectGameViewModel(assigned, level);
}

describe('game board components', () => {
  it('renders the header with level name, progress, and remaining moves', async () => {
    await render(
      <GameHeader
        levelName="First Bloom"
        movesRemaining={72}
        completedCategories={1}
        totalCategories={3}
      />,
    );

    expect(screen.getByText('First Bloom')).toBeTruthy();
    expect(screen.getByText('1 / 3 categories')).toBeTruthy();
    expect(screen.getByText('72')).toBeTruthy();
    expect(screen.getByText('Moves left')).toBeTruthy();
  });

  it('groups the level name, progress and moves in one status pill between the round buttons', async () => {
    await render(
      <GameHeader
        levelName="First Bloom"
        movesRemaining={72}
        completedCategories={1}
        totalCategories={3}
      />,
    );

    const pill = screen.getByTestId('game-status-pill');
    expect(within(pill).getByText('First Bloom')).toBeTruthy();
    expect(within(pill).getByText('1 / 3 categories')).toBeTruthy();
    expect(within(pill).getByTestId('moves-pill')).toBeTruthy();
    expect(within(pill).queryByTestId('game-back-button')).toBeNull();
    expect(within(pill).queryByTestId('game-menu-button')).toBeNull();
    expect(screen.getByTestId('game-back-button')).toBeTruthy();
    expect(screen.getByTestId('game-menu-button')).toBeTruthy();
  });

  it('highlights the move counter when moves are low', async () => {
    await render(
      <GameHeader
        levelName="First Bloom"
        movesRemaining={4}
        completedCategories={0}
        totalCategories={3}
      />,
    );

    expect(screen.getByText('4')).toHaveStyle({ color: '#FFFFFF' });
  });

  it('renders an active foundation slot with its category, words, and progress', async () => {
    const viewModel = await activeFlowersViewModel();

    await render(
      <Foundation
        slots={viewModel.foundationSlots}
        spacing={{ gap: 20, edge: 10 }}
        boardPadding={12}
        cardWidth={60}
        cardHeight={84}
      />,
    );

    expect(screen.queryByText('Foundation')).toBeNull();
    expect(screen.getAllByText('Flowers').length).toBeGreaterThan(0);
    expect(screen.getByText('1 / 4')).toBeTruthy();
    expect(screen.queryByText('Rose')).toBeNull();
    expect(screen.getAllByText('+')).toHaveLength(2);
  });

  it('sizes every foundation slot to exactly one card, empty or active', async () => {
    const viewModel = await activeFlowersViewModel();

    await render(
      <Foundation
        slots={viewModel.foundationSlots}
        spacing={{ gap: 20, edge: 10 }}
        boardPadding={12}
        cardWidth={60}
        cardHeight={84}
      />,
    );

    for (const slotIndex of [0, 1, 2]) {
      const slot = screen.getByTestId(`foundation-slot-${slotIndex}`);
      expect(StyleSheet.flatten(slot.props.style)).toEqual(
        expect.objectContaining({ width: 60, height: 84 }),
      );
    }
  });

  it('sizes the category card in an active slot to exactly one card', async () => {
    const viewModel = await activeFlowersViewModel();

    await render(
      <Foundation
        slots={viewModel.foundationSlots}
        spacing={{ gap: 20, edge: 10 }}
        boardPadding={12}
        cardWidth={60}
        cardHeight={84}
      />,
    );

    const category = screen.getByTestId('foundation-category-0');
    expect(StyleSheet.flatten(category.props.style)).toEqual(
      expect.objectContaining({ width: 60, height: 84 }),
    );
  });

  it('shows an active slot progress without listing its assigned words', async () => {
    const viewModel = await activeFlowersViewModel();

    await render(
      <Foundation
        slots={viewModel.foundationSlots}
        spacing={{ gap: 20, edge: 10 }}
        boardPadding={12}
        cardWidth={60}
        cardHeight={84}
      />,
    );

    const slot = screen.getByTestId('foundation-slot-0');
    expect(within(slot).getByText('1 / 4')).toBeTruthy();
    expect(within(slot).queryByText('Rose')).toBeNull();
  });

  it('renders empty foundation slots with an invite affordance', async () => {
    const { level, state } = await loadLevel();
    const viewModel = selectGameViewModel(state, level);

    await render(
      <Foundation
        slots={viewModel.foundationSlots}
        spacing={{ gap: 20, edge: 10 }}
        boardPadding={12}
        cardWidth={60}
        cardHeight={84}
      />,
    );

    expect(screen.getAllByText('+')).toHaveLength(3);
    expect(screen.queryByText('Empty')).toBeNull();
    for (const slotIndex of [0, 1, 2]) {
      expect(screen.getByTestId(`foundation-slot-${slotIndex}`)).toBeTruthy();
    }
  });

  it('places the foundation slots by the given spacing and breaks out of the board padding', async () => {
    const viewModel = await activeFlowersViewModel();

    await render(
      <Foundation
        slots={viewModel.foundationSlots}
        spacing={{ gap: 20, edge: 10 }}
        boardPadding={12}
        cardWidth={60}
        cardHeight={84}
      />,
    );

    const scroll = screen.getByTestId('foundation-scroll');
    expect(StyleSheet.flatten(scroll.props.contentContainerStyle)).toEqual(
      expect.objectContaining({ gap: 20, paddingHorizontal: 10, justifyContent: 'center' }),
    );
    expect(StyleSheet.flatten(screen.getByTestId('foundation').props.style)).toEqual(
      expect.objectContaining({ marginHorizontal: -12 }),
    );
  });

  it('shows the remaining draw cards and only enables recycle when appropriate', async () => {
    const user = userEvent.setup();
    const onDraw = jest.fn();
    const onRecycle = jest.fn();

    await render(
      <DrawPile
        remainingCount={3}
        canDraw
        canRecycle={false}
        cardWidth={60}
        cardHeight={84}
        onDraw={onDraw}
        onRecycle={onRecycle}
      />,
    );

    expect(screen.getByText('3 left').props.numberOfLines).toBe(1);
    await user.press(screen.getByTestId('draw-pile-button'));
    expect(onDraw).toHaveBeenCalledTimes(1);
    expect(onRecycle).not.toHaveBeenCalled();
  });

  it('offers recycle when the draw pile is empty', async () => {
    const user = userEvent.setup();
    const onRecycle = jest.fn();

    await render(
      <DrawPile
        remainingCount={0}
        canDraw={false}
        canRecycle
        cardWidth={60}
        cardHeight={84}
        onRecycle={onRecycle}
      />,
    );

    expect(screen.queryByText('Empty')).toBeNull();
    expect(screen.queryByTestId('recycle-button')).toBeNull();
    expect(screen.queryByText('Recycle')).toBeNull();
    expect(
      screen.getByTestId('draw-pile-recycle-icon', { includeHiddenElements: true }),
    ).toBeTruthy();
    await user.press(screen.getByTestId('draw-pile-button'));
    expect(onRecycle).toHaveBeenCalledTimes(1);
  });

  it('does nothing when both the draw and waste piles are empty', async () => {
    const user = userEvent.setup();
    const onDraw = jest.fn();
    const onRecycle = jest.fn();

    await render(
      <DrawPile
        remainingCount={0}
        canDraw={false}
        canRecycle={false}
        cardWidth={60}
        cardHeight={84}
        onDraw={onDraw}
        onRecycle={onRecycle}
      />,
    );

    expect(
      screen.queryByTestId('draw-pile-recycle-icon', { includeHiddenElements: true }),
    ).toBeNull();
    await user.press(screen.getByTestId('draw-pile-button'));
    expect(onDraw).not.toHaveBeenCalled();
    expect(onRecycle).not.toHaveBeenCalled();
  });

  it('shows an empty waste pile with no visible text', async () => {
    const { level, state } = await loadLevel();
    const viewModel = selectGameViewModel(state, level);

    expect(viewModel.wastePile.isEmpty).toBe(true);

    await render(<WastePile wastePile={viewModel.wastePile} cardWidth={60} cardHeight={84} />);

    expect(screen.queryByText('Waste empty')).toBeNull();
    expect(screen.queryByText('Waste pile')).toBeNull();
  });

  it('makes only the top waste card pressable', async () => {
    const user = userEvent.setup();
    const onCardPress = jest.fn();
    const { level, state } = await loadLevel();
    const once = apply(state, { type: 'DRAW_CARD' });
    const twice = apply(once, { type: 'DRAW_CARD' });
    const viewModel = selectGameViewModel(twice, level);
    const cards = viewModel.wastePile.cards;

    expect(cards).toHaveLength(2);

    await render(
      <WastePile
        wastePile={viewModel.wastePile}
        cardWidth={60}
        cardHeight={84}
        onCardPress={onCardPress}
      />,
    );

    await user.press(screen.getByTestId(`waste-card-${cards[0].id}`));
    expect(onCardPress).not.toHaveBeenCalled();

    await user.press(screen.getByTestId(`waste-card-${cards[1].id}`));
    expect(onCardPress).toHaveBeenCalledWith(cards[1].id);
  });

  it('renders the feedback banner only when there is feedback', async () => {
    const { rerender } = await render(<FeedbackBanner feedback={null} />);
    expect(screen.queryByTestId('feedback-banner')).toBeNull();

    await rerender(<FeedbackBanner feedback={{ message: 'Rose does not belong to Pets.' }} />);
    expect(screen.getByText('Rose does not belong to Pets.')).toBeTruthy();
  });

  it('renders a status hint when the out-of-moves status is projected', async () => {
    const { level, state } = await loadLevel();
    const outOfMoves: GameState = {
      ...state,
      status: GAME_STATUS.OUT_OF_MOVES,
      movesRemaining: 0,
    };
    const viewModel = selectGameViewModel(outOfMoves, level);

    expect(viewModel.isOutOfMoves).toBe(true);
    expect(viewModel.movesRemaining).toBe(0);
    expect(viewModel.completedCategoryNames).toEqual([]);
  });

  it('maps category and word labels from the level data', async () => {
    const { level, state } = await loadLevel();
    const viewModel = selectGameViewModel(state, level);
    const labels = viewModel.tableauColumns.flatMap((column) =>
      column.cards.map((card) => card.label),
    );

    expect(labels).toEqual(
      expect.arrayContaining(['Tulip', 'Rose', 'Flowers', 'Dog', 'Cat', 'Pets']),
    );
  });
});
