import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import {
  cardId,
  categoryCardId,
  createEngineFixture,
  createFixture,
  engineSolution,
  wordCardId,
} from '@tests/support/fixtures/engine';
import type { Selection } from '@/presentation/models/selection';
import { selectGameViewModel } from '@/presentation/selectors/game-view-model';

function apply(state: GameState, action: GameAction): GameState {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    throw new Error(`Fixture action was rejected: ${validation.rejection.message}`);
  }

  return gameReducer(state, validation.action).state;
}

describe('selectGameViewModel', () => {
  it('maps the level, tableau, and initial piles', () => {
    const { level, state } = createEngineFixture();

    const viewModel = selectGameViewModel(state, level);

    expect(viewModel.levelId).toBe('level-engine');
    expect(viewModel.levelName).toBe('Engine Level');
    expect(viewModel.movesRemaining).toBe(40);
    expect(viewModel.tableauColumns).toHaveLength(4);
    expect(viewModel.tableauColumns[0].cards.map((card) => card.label)).toEqual([
      'Tulip',
      'Flowers',
    ]);
    expect(viewModel.tableauColumns[3].cards.map((card) => card.label)).toEqual(['Blue', 'Colors']);
    expect(viewModel.tableauColumns[0].topCardId).toBe(cardId('category-flowers'));
    expect(viewModel.drawPile.remainingCount).toBe(1);
    expect(viewModel.drawPile.canDraw).toBe(true);
    expect(viewModel.drawPile.canRecycle).toBe(false);
    expect(viewModel.wastePile.isEmpty).toBe(true);
  });

  it('marks only the requested card as selected', () => {
    const { level, state } = createEngineFixture();
    const selected = cardId('word-flowers-tulip');

    const viewModel = selectGameViewModel(state, level, { selectedCardId: selected });
    const selectedCards = viewModel.tableauColumns
      .flatMap((column) => column.cards)
      .filter((card) => card.selected);

    expect(selectedCards).toHaveLength(1);
    expect(selectedCards[0].id).toBe(selected);
    expect(selectedCards[0].kind).toBe('word');
  });

  it('maps an active foundation slot with words and progress', () => {
    const { level, state } = createEngineFixture();
    const activated = apply(state, {
      type: 'ACTIVATE_CATEGORY',
      cardId: cardId('category-flowers'),
      slotIndex: 0,
    });
    const assigned = apply(activated, {
      type: 'ASSIGN_WORD',
      cardId: cardId('word-flowers-tulip'),
      slotIndex: 0,
    });

    const slot = selectGameViewModel(assigned, level).foundationSlots[0];

    expect(slot.isEmpty).toBe(false);
    expect(slot.categoryName).toBe('Flowers');
    expect(slot.assignedCount).toBe(1);
    expect(slot.requiredCount).toBe(2);
    expect(slot.progress).toBe(0.5);
    expect(slot.progressLabel).toBe('1 / 2');
    expect(slot.words.map((card) => card.label)).toEqual(['Tulip']);
  });

  it('maps empty foundation slots', () => {
    const { level, state } = createEngineFixture();

    const slots = selectGameViewModel(state, level).foundationSlots;

    expect(slots).toHaveLength(2);
    expect(slots.every((slot) => slot.isEmpty)).toBe(true);
    expect(slots[0].progressLabel).toBe('Empty');
  });

  it('maps the waste pile and marks the top card', () => {
    const { level, state } = createEngineFixture();
    const drawn = apply(state, { type: 'DRAW_CARD' });

    const viewModel = selectGameViewModel(drawn, level);

    expect(viewModel.wastePile.cards).toHaveLength(1);
    expect(viewModel.wastePile.cards[0].isTop).toBe(true);
    expect(viewModel.wastePile.topCardId).toBe(cardId('word-flowers-rose'));
    expect(viewModel.drawPile.remainingCount).toBe(0);
    expect(viewModel.drawPile.canDraw).toBe(false);
    expect(viewModel.drawPile.canRecycle).toBe(true);
  });

  it('reports completion and clears remaining categories', () => {
    const { level, state } = createEngineFixture();
    const completed = engineSolution().reduce(apply, state);

    const viewModel = selectGameViewModel(completed, level);

    expect(completed.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
    expect(viewModel.isLevelCompleted).toBe(true);
    expect(viewModel.isPlaying).toBe(false);
    expect(viewModel.completedCategories).toBe(3);
    expect(viewModel.totalCategories).toBe(3);
    expect(viewModel.completedCategoryNames).toEqual(['Flowers', 'Pets', 'Colors']);
    expect(viewModel.remainingCategoryNames).toEqual([]);
    expect(viewModel.drawPile.canDraw).toBe(false);
    expect(viewModel.drawPile.canRecycle).toBe(false);
  });

  it('reports the out-of-moves state and blocks draw and recycle', () => {
    const { level, state } = createEngineFixture();
    const outOfMoves: GameState = {
      ...state,
      status: GAME_STATUS.OUT_OF_MOVES,
      movesRemaining: 0,
    };

    const viewModel = selectGameViewModel(outOfMoves, level);

    expect(viewModel.isOutOfMoves).toBe(true);
    expect(viewModel.drawPile.canDraw).toBe(false);
    expect(viewModel.drawPile.canRecycle).toBe(false);
  });
});

describe('selectGameViewModel valid destinations', () => {
  function createDestinationFixture() {
    return createFixture({
      categories: [
        { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
        { id: 'trees', name: 'Trees', words: ['Oak'] },
      ],
      tableau: [
        [wordCardId('flowers', 'Rose'), categoryCardId('flowers')],
        [wordCardId('flowers', 'Tulip')],
        [],
      ],
      drawPile: [wordCardId('trees', 'Oak'), categoryCardId('trees')],
    });
  }

  const flowersSelection: Selection = {
    kind: 'tableau',
    cardId: cardId(categoryCardId('flowers')),
    columnIndex: 0,
  };

  it('marks a matching tableau column as a valid destination', () => {
    const { level, state } = createDestinationFixture();

    const viewModel = selectGameViewModel(state, level, { selection: flowersSelection });

    expect(viewModel.tableauColumns[1].validDestination).toBe(true);
    expect(viewModel.tableauColumns[0].validDestination).toBe(false);
  });

  it('marks an empty column as a valid destination', () => {
    const { level, state } = createDestinationFixture();

    const viewModel = selectGameViewModel(state, level, { selection: flowersSelection });

    expect(viewModel.tableauColumns[2].validDestination).toBe(true);
  });

  it('marks no destinations without a selection', () => {
    const { level, state } = createDestinationFixture();

    const viewModel = selectGameViewModel(state, level);

    expect(viewModel.tableauColumns.every((column) => !column.validDestination)).toBe(true);
    expect(viewModel.foundationSlots.every((slot) => !slot.validDestination)).toBe(true);
  });

  it('marks an empty slot as valid for a selected category card', () => {
    const { level, state } = createFixture({
      categories: [{ id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] }],
      tableau: [[categoryCardId('flowers')], [wordCardId('flowers', 'Tulip')]],
      drawPile: [wordCardId('flowers', 'Rose')],
    });

    const viewModel = selectGameViewModel(state, level, { selection: flowersSelection });

    expect(viewModel.foundationSlots[0].validDestination).toBe(true);
  });

  it('marks an active slot as valid for a selected word', () => {
    const { level, state } = createFixture({
      categories: [{ id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] }],
      tableau: [[categoryCardId('flowers')], [wordCardId('flowers', 'Tulip')]],
      drawPile: [wordCardId('flowers', 'Rose')],
    });
    const activated = apply(state, {
      type: 'ACTIVATE_CATEGORY',
      cardId: cardId(categoryCardId('flowers')),
      slotIndex: 0,
    });

    const viewModel = selectGameViewModel(activated, level, {
      selection: {
        kind: 'tableau',
        cardId: cardId(wordCardId('flowers', 'Tulip')),
        columnIndex: 1,
      },
    });

    expect(viewModel.foundationSlots[0].validDestination).toBe(true);
  });

  it('marks no destinations when out of moves', () => {
    const { level, state } = createDestinationFixture();
    const outOfMoves: GameState = {
      ...state,
      status: GAME_STATUS.OUT_OF_MOVES,
      movesRemaining: 0,
    };

    const viewModel = selectGameViewModel(outOfMoves, level, { selection: flowersSelection });

    expect(viewModel.tableauColumns.every((column) => !column.validDestination)).toBe(true);
    expect(viewModel.foundationSlots.every((slot) => !slot.validDestination)).toBe(true);
  });
});
