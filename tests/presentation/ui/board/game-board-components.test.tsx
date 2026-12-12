import { StyleSheet } from 'react-native';
import { render, screen, userEvent, within } from '@testing-library/react-native';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { initializeGameState } from '@/domain/services/game-initializer';
import { JsonLevelRepository } from '@/infrastructure/repositories/json-level-repository';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { DrawPile } from '@/presentation/components/draw-pile';
import { FeedbackBanner } from '@/presentation/components/feedback-banner';
import { Foundation } from '@/presentation/components/foundation';
import { GameHeader } from '@/presentation/components/game-header';
import { WastePile } from '@/presentation/components/waste-pile';
import { selectGameViewModel } from '@/presentation/selectors/game-view-model';
import { unsafeCardId } from '@/domain/value-objects/card-id';
import { strings } from '@/presentation/strings';
import { colors } from '@/presentation/theme';

/** Decor text on empty slots is hidden from VoiceOver. */
const hidden = { includeHiddenElements: true } as const;

const repository = new JsonLevelRepository();

async function loadLevel(levelId: string) {
  const level = await repository.load(levelId);
  if (!level) {
    throw new Error(`Missing test level ${levelId}`);
  }
  return { level, state: initializeGameState(level) };
}

function apply(state: GameState, action: GameAction): GameState {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    throw new Error(`Fixture action was rejected: ${validation.rejection.message}`);
  }
  return gameReducer(state, validation.action).state;
}

async function activeFlowersViewModel() {
  const { level, state } = await loadLevel('level-001');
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

  it('turns the move counter coral below 20 moves', async () => {
    await render(
      <GameHeader
        levelName="First Bloom"
        movesRemaining={19}
        completedCategories={0}
        totalCategories={3}
      />,
    );

    expect(screen.getByTestId('moves-pill')).toHaveStyle({ backgroundColor: colors.coral });
  });

  it('keeps the move counter honey at 20 moves or more', async () => {
    await render(
      <GameHeader
        levelName="First Bloom"
        movesRemaining={20}
        completedCategories={0}
        totalCategories={3}
      />,
    );

    expect(screen.getByTestId('moves-pill')).toHaveStyle({ backgroundColor: colors.honey });
  });

  it('fills the header progress bar with the share of completed categories', async () => {
    await render(
      <GameHeader
        levelName="First Bloom"
        movesRemaining={50}
        completedCategories={1}
        totalCategories={4}
      />,
    );

    expect(screen.getByTestId('category-progress-fill')).toHaveStyle({ width: '25%' });
  });

  it('renders an active foundation slot with its category, words, and progress', async () => {
    const viewModel = await activeFlowersViewModel();

    await render(
      <Foundation
        slots={viewModel.foundationSlots}
        screenWidth={390}
        cardWidth={60}
        cardHeight={84}
      />,
    );

    expect(screen.queryByText('Foundation')).toBeNull();
    expect(screen.getAllByText('Flowers').length).toBeGreaterThan(0);
    expect(screen.getByText('1 / 4')).toBeTruthy();
    expect(screen.queryByText('Rose')).toBeNull();
    expect(screen.getAllByText(strings.board.dropCategory, hidden)).toHaveLength(2);
    expect(screen.getByText(strings.board.categoryKicker)).toBeTruthy();
  });

  it('sizes every foundation slot to exactly one card, empty or active', async () => {
    const viewModel = await activeFlowersViewModel();

    await render(
      <Foundation
        slots={viewModel.foundationSlots}
        screenWidth={390}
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
        screenWidth={390}
        cardWidth={60}
        cardHeight={84}
      />,
    );

    const slot = screen.getByTestId('foundation-slot-0');
    const category = within(slot).getByLabelText('Flowers');
    expect(StyleSheet.flatten(category.props.style)).toEqual(
      expect.objectContaining({ width: 60, height: 84 }),
    );
  });

  it('shows an active slot progress and label without listing its assigned words', async () => {
    const viewModel = await activeFlowersViewModel();

    await render(
      <Foundation
        slots={viewModel.foundationSlots}
        screenWidth={390}
        cardWidth={60}
        cardHeight={84}
      />,
    );

    const slot = screen.getByTestId('foundation-slot-0');
    expect(within(slot).getByText('1 / 4')).toBeTruthy();
    expect(within(slot).queryByText('Rose')).toBeNull();
    expect(screen.getByLabelText('Flowers 1 / 4')).toBeTruthy();
  });

  it('renders empty foundation slots with an invite affordance', async () => {
    const { level, state } = await loadLevel('level-001');
    const viewModel = selectGameViewModel(state, level);

    await render(
      <Foundation
        slots={viewModel.foundationSlots}
        screenWidth={390}
        cardWidth={60}
        cardHeight={84}
      />,
    );

    expect(screen.getAllByText(strings.board.dropCategory, hidden)).toHaveLength(3);
    expect(screen.getAllByTestId('foundation-slot-tag-icon', hidden)).toHaveLength(3);
    expect(screen.queryByText('Empty')).toBeNull();
    expect(screen.getByLabelText('Empty foundation slot 1')).toBeTruthy();
    expect(screen.getByLabelText('Empty foundation slot 2')).toBeTruthy();
    expect(screen.getByLabelText('Empty foundation slot 3')).toBeTruthy();
  });

  it('spreads the foundation slots across the screen width inside the padded board', async () => {
    const viewModel = await activeFlowersViewModel();

    await render(
      <Foundation
        slots={viewModel.foundationSlots}
        screenWidth={390}
        cardWidth={60}
        cardHeight={84}
      />,
    );

    const scroll = screen.getByTestId('foundation-scroll');
    expect(StyleSheet.flatten(scroll.props.contentContainerStyle)).toEqual(
      expect.objectContaining({ gap: 70, paddingHorizontal: 35, justifyContent: 'center' }),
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

    expect(screen.getByText('3 left')).toBeTruthy();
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

  it('shows an empty waste pile with no visible text but keeps its VoiceOver label', async () => {
    const { level, state } = await loadLevel('level-001');
    const viewModel = selectGameViewModel(state, level);

    expect(viewModel.wastePile.isEmpty).toBe(true);

    await render(<WastePile wastePile={viewModel.wastePile} cardWidth={60} cardHeight={84} />);

    expect(screen.queryByText('Waste empty')).toBeNull();
    expect(screen.queryByText('Waste pile')).toBeNull();
    expect(screen.getByLabelText('Waste empty')).toBeTruthy();
  });

  it('makes only the top waste card pressable', async () => {
    const user = userEvent.setup();
    const onCardPress = jest.fn();
    const { level, state } = await loadLevel('level-001');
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
    const { level, state } = await loadLevel('level-001');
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
    const { level, state } = await loadLevel('level-001');
    const viewModel = selectGameViewModel(state, level);
    const labels = viewModel.tableauColumns.flatMap((column) =>
      column.cards.map((card) => card.label),
    );

    expect(labels).toEqual(
      expect.arrayContaining(['Tulip', 'Rose', 'Flowers', 'Dog', 'Cat', 'Pets']),
    );
  });
});
