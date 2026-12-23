import { createEmptyFoundationSlot } from '@/domain/entities/foundation-slot';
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
  setCardFaceUp,
  wordCardId,
} from '@tests/support/fixtures/engine';
import { play } from '@tests/support/fixtures/locks';
import { withSavedWords } from '@tests/support/fixtures/saved-words';
import {
  APPLE,
  COLORS,
  createStuckFixture,
  DOG,
  STUCK_SPEC,
  TULIP,
} from '@tests/support/fixtures/stuck';
import { de } from '@/presentation/i18n/strings-de';
import { locateSelection, type Selection } from '@/presentation/models/selection';
import { selectGameViewModel, WASTE_VISIBLE_CARDS } from '@/presentation/selectors/game-view-model';

function apply(state: GameState, action: GameAction): GameState {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    throw new Error(`Fixture action was rejected: ${validation.rejection.message}`);
  }

  return gameReducer(state, validation.action).state;
}

describe('selectGameViewModel', () => {
  it('names a generated level by its difficulty in the language of the strings', () => {
    const { level, state } = createEngineFixture();
    const generated = { ...level, id: 'gen-hard-5', name: 'Hard' };

    expect(selectGameViewModel(state, generated).levelName).toBe('Hard');
    expect(selectGameViewModel(state, generated, { strings: de }).levelName).toBe('Schwer');
  });

  it('keeps the name of a level that is not a generated one', () => {
    const { level, state } = createEngineFixture();

    const other = { ...level, id: 'level-engine' };

    expect(selectGameViewModel(state, other, { strings: de }).levelName).toBe('Engine Level');
  });

  it('labels an empty foundation slot in the language of the strings', () => {
    const { level, state } = createEngineFixture();

    expect(selectGameViewModel(state, level).foundationSlots[0].progressLabel).toBe('Empty');
    expect(
      selectGameViewModel(state, level, { strings: de }).foundationSlots[0].progressLabel,
    ).toBe('Leer');
  });

  it('maps the level, tableau, and initial piles', () => {
    const { level, state } = createEngineFixture();

    const viewModel = selectGameViewModel(state, level);

    expect(viewModel.levelId).toBe('gen-custom-1');
    expect(viewModel.levelName).toBe('Custom');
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

    const viewModel = selectGameViewModel(state, level, {
      selection: locateSelection(state, selected),
    });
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
    expect(slot).not.toHaveProperty('progress');
    expect(slot.progressLabel).toBe('1 / 2');
    expect(slot).not.toHaveProperty('words');
  });

  it('marks only the pulsed slot with the pulse id', () => {
    const { level, state } = createEngineFixture();

    const pulsed = selectGameViewModel(state, level, { pulse: { id: 7, slotIndex: 1 } });
    const plain = selectGameViewModel(state, level);

    expect(pulsed.foundationSlots.map((slot) => slot.pulseKey)).toEqual([null, 7]);
    expect(plain.foundationSlots.map((slot) => slot.pulseKey)).toEqual([null, null]);
  });

  describe('completing category (docs/game-rules.md §8.3)', () => {
    function flowersCompleted() {
      const { level, state } = createEngineFixture();
      const completed = engineSolution().slice(0, 4).reduce(apply, state);
      const flowers = level.categories.find((category) => category.name === 'Flowers');
      if (!flowers) {
        throw new Error('Fixture has no Flowers category');
      }
      return {
        level,
        state: completed,
        categoryId: flowers.id,
        requiredCount: flowers.requiredCount,
      };
    }

    it('shows the completed card at full count in its empty slot, which stays an empty slot', () => {
      const { level, state, categoryId, requiredCount } = flowersCompleted();

      const slots = selectGameViewModel(state, level, {
        completing: { id: 3, slotIndex: 0, categoryId },
      }).foundationSlots;

      expect(slots[0].completing).toEqual({ key: 3, categoryName: 'Flowers', requiredCount });
      expect(slots[0].isEmpty).toBe(true);
      expect(slots[0].progressLabel).toBe('Empty');
      expect(slots[1].completing).toBeNull();
      expect(selectGameViewModel(state, level).foundationSlots[0].completing).toBeNull();
    });

    it('drops the completing look once a new category fills the slot', () => {
      const { level, state, categoryId } = flowersCompleted();
      const refilled = engineSolution().slice(4, 6).reduce(apply, state);

      const slot = selectGameViewModel(refilled, level, {
        completing: { id: 3, slotIndex: 0, categoryId },
      }).foundationSlots[0];

      expect(slot.completing).toBeNull();
      expect(slot.categoryName).toBe('Pets');
    });
  });

  it('marks only the pulsed column and its landed cards', () => {
    const { level, state } = createEngineFixture();
    const landed = state.tableau[2].slice(-1);

    const pulsed = selectGameViewModel(state, level, {
      columnPulse: { id: 4, columnIndex: 2, cardIds: landed },
    });
    const plain = selectGameViewModel(state, level);

    expect(pulsed.tableauColumns.map((column) => column.pulseKey)).toEqual([null, null, 4, null]);
    expect(pulsed.tableauColumns[2].pulseCardIds).toEqual(landed);
    expect(pulsed.tableauColumns[0].pulseCardIds).toEqual([]);
    expect(plain.tableauColumns.map((column) => column.pulseKey)).toEqual([null, null, null, null]);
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

describe('selectGameViewModel waste pile visibility', () => {
  function createWasteFixture() {
    return createFixture({
      id: 'level-waste',
      name: 'Waste Level',
      moves: 40,
      foundationSlots: 1,
      categories: [
        {
          id: 'letters',
          name: 'Letters',
          words: ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot'],
        },
      ],
      tableau: [[wordCardId('letters', 'Foxtrot'), categoryCardId('letters')]],
      // The draw pile is ordered bottom to next drawable, so the last entry is drawn first.
      drawPile: [
        wordCardId('letters', 'Echo'),
        wordCardId('letters', 'Delta'),
        wordCardId('letters', 'Charlie'),
        wordCardId('letters', 'Bravo'),
        wordCardId('letters', 'Alpha'),
      ],
    });
  }

  function drawTimes(state: GameState, count: number): GameState {
    let current = state;
    for (let index = 0; index < count; index += 1) {
      current = apply(current, { type: 'DRAW_CARD' });
    }
    return current;
  }

  it('caps the visible waste cards at the newest three', () => {
    const { level, state } = createWasteFixture();
    const drawn = drawTimes(state, 5);

    const viewModel = selectGameViewModel(drawn, level);

    expect(WASTE_VISIBLE_CARDS).toBe(3);
    expect(drawn.wastePile).toHaveLength(5);
    expect(viewModel.wastePile.cards.map((card) => card.id)).toEqual(drawn.wastePile.slice(-3));
    expect(viewModel.wastePile.cards.map((card) => card.label)).toEqual([
      'Charlie',
      'Delta',
      'Echo',
    ]);
  });

  it('lists only the top card as isTop among the visible cards', () => {
    const { level, state } = createWasteFixture();
    const drawn = drawTimes(state, 5);

    const cards = selectGameViewModel(drawn, level).wastePile.cards;

    expect(cards.map((card) => card.isTop)).toEqual([false, false, true]);
    expect(cards[cards.length - 1].id).toBe(drawn.wastePile[drawn.wastePile.length - 1]);
  });

  it('keeps the top card id on the newest card and reports a non-empty pile', () => {
    const { level, state } = createWasteFixture();
    const drawn = drawTimes(state, 5);

    const wastePile = selectGameViewModel(drawn, level).wastePile;

    expect(wastePile.topCardId).toBe(drawn.wastePile[drawn.wastePile.length - 1]);
    expect(wastePile.isEmpty).toBe(false);
  });

  it('lists every drawn card when fewer than three are in the waste pile', () => {
    const { level, state } = createWasteFixture();
    const drawn = drawTimes(state, 2);

    const wastePile = selectGameViewModel(drawn, level).wastePile;

    expect(wastePile.cards.map((card) => card.id)).toEqual(drawn.wastePile);
    expect(wastePile.cards.map((card) => card.label)).toEqual(['Alpha', 'Bravo']);
    expect(wastePile.cards.map((card) => card.isTop)).toEqual([false, true]);
  });
});

describe('category word count', () => {
  const RUN_SPEC = {
    id: 'level-word-count',
    name: 'Word Count Level',
    moves: 20,
    foundationSlots: 2,
    categories: [
      { id: 'fruit', name: 'Fruit', words: ['Apple', 'Pear', 'Plum'] },
      { id: 'tools', name: 'Tools', words: ['Saw', 'Drill'] },
    ],
    tableau: [
      [wordCardId('fruit', 'Apple'), wordCardId('fruit', 'Pear'), categoryCardId('fruit')],
      [wordCardId('tools', 'Saw'), categoryCardId('tools')],
      [wordCardId('tools', 'Drill')],
    ],
    drawPile: [wordCardId('fruit', 'Plum')],
  };

  function cardIn(viewModel: ReturnType<typeof selectGameViewModel>, id: string) {
    const card = viewModel.tableauColumns
      .flatMap((column) => column.cards)
      .concat(viewModel.wastePile.cards)
      .find((candidate) => candidate.id === cardId(id));
    if (!card) {
      throw new Error(`No card ${id} in the view model`);
    }
    return card;
  }

  it('counts the face-up words of its own category directly below a tableau category card', () => {
    const { level, state } = createFixture({
      ...RUN_SPEC,
      faceUp: { [wordCardId('fruit', 'Apple')]: true, [wordCardId('fruit', 'Pear')]: true },
    });

    const card = cardIn(selectGameViewModel(state, level), categoryCardId('fruit'));

    expect(card.wordCount).toEqual({ current: 2, total: 3 });
  });

  it('stops the run at a face-down card', () => {
    const { level, state } = createFixture({
      ...RUN_SPEC,
      faceUp: { [wordCardId('fruit', 'Pear')]: true },
    });

    const card = cardIn(selectGameViewModel(state, level), categoryCardId('fruit'));

    expect(card.wordCount).toEqual({ current: 1, total: 3 });
  });

  it('shows 0 for a category card on face-down cards or alone in its column', () => {
    const { level, state } = createFixture({
      ...RUN_SPEC,
      tableau: [
        [wordCardId('fruit', 'Apple'), wordCardId('fruit', 'Pear'), wordCardId('fruit', 'Plum')],
        [wordCardId('tools', 'Saw'), categoryCardId('tools')],
        [categoryCardId('fruit')],
      ],
      drawPile: [wordCardId('tools', 'Drill')],
    });

    const viewModel = selectGameViewModel(state, level);

    expect(cardIn(viewModel, categoryCardId('tools')).wordCount).toEqual({ current: 0, total: 2 });
    expect(cardIn(viewModel, categoryCardId('fruit')).wordCount).toEqual({ current: 0, total: 3 });
  });

  it('shows 0 for a face-up category card on the waste pile', () => {
    const { level, state } = createFixture({
      ...RUN_SPEC,
      tableau: [
        [wordCardId('fruit', 'Apple'), wordCardId('fruit', 'Pear'), wordCardId('fruit', 'Plum')],
        [wordCardId('tools', 'Saw'), categoryCardId('tools')],
        [wordCardId('tools', 'Drill')],
      ],
      drawPile: [categoryCardId('fruit')],
    });
    const drawn = apply(state, { type: 'DRAW_CARD' });

    const card = cardIn(selectGameViewModel(drawn, level), categoryCardId('fruit'));

    expect(card.wordCount).toEqual({ current: 0, total: 3 });
  });

  it('gives word cards and face-down category cards no count', () => {
    const { level, state } = createFixture({
      ...RUN_SPEC,
      tableau: [
        [categoryCardId('fruit'), wordCardId('fruit', 'Apple'), wordCardId('fruit', 'Pear')],
        [wordCardId('tools', 'Saw'), categoryCardId('tools')],
        [wordCardId('tools', 'Drill')],
      ],
    });

    const viewModel = selectGameViewModel(state, level);

    expect(cardIn(viewModel, categoryCardId('fruit')).wordCount).toBeNull();
    expect(cardIn(viewModel, wordCardId('fruit', 'Pear')).wordCount).toBeNull();
  });

  it('keeps the count when the game is no longer playing', () => {
    const { level, state } = createFixture({
      ...RUN_SPEC,
      faceUp: { [wordCardId('fruit', 'Pear')]: true },
    });
    const over: GameState = { ...state, status: GAME_STATUS.OUT_OF_MOVES };

    const card = cardIn(selectGameViewModel(over, level), categoryCardId('fruit'));

    expect(card.wordCount).toEqual({ current: 1, total: 3 });
  });
});

describe('selectGameViewModel and Send back (docs/game-rules.md §8.5, §8.6)', () => {
  const colorsOnWaste = () => {
    const { level, state } = createStuckFixture();
    let next = play(state, { type: 'SEND_BACK_CATEGORY', slotIndex: 0 });
    for (let draw = 0; draw < 4; draw += 1) {
      next = play(next, { type: 'DRAW_CARD' });
    }
    return { level, state: next };
  };

  it('counts the saved words and the stack below, with a stack mark', () => {
    const flowers = cardId(categoryCardId('flowers'));
    const fixture = createEngineFixture();
    const stacked = setCardFaceUp(fixture.state, cardId(wordCardId('flowers', 'Tulip')), true);
    const state = withSavedWords(stacked, flowers, [cardId(wordCardId('flowers', 'Rose'))]);

    const card = selectGameViewModel(state, fixture.level).tableauColumns[0].cards.at(-1);

    expect(card).toMatchObject({ wordCount: { current: 2, total: 2 }, stackMark: true });
  });

  it('shows the saved count on the top waste card', () => {
    const { level, state } = colorsOnWaste();

    const top = selectGameViewModel(state, level).wastePile.cards.at(-1);

    expect(top).toMatchObject({
      id: cardId(COLORS),
      wordCount: { current: 1, total: 2 },
      stackMark: true,
    });
  });

  it('shows no count and no mark on the face-down card', () => {
    const { level, state } = createStuckFixture();
    const sentBack = play(state, { type: 'SEND_BACK_CATEGORY', slotIndex: 0 });
    const moved: GameState = {
      ...sentBack,
      tableau: [...sentBack.tableau.slice(0, 1), [cardId(COLORS), ...sentBack.tableau[1]]],
      drawPile: sentBack.drawPile.slice(1),
    };

    const card = selectGameViewModel(moved, level).tableauColumns[1].cards[0];

    expect(card).toMatchObject({ id: cardId(COLORS), faceUp: false, stackMark: false });
    expect(card.wordCount).toBeNull();
  });

  it('marks no category card without saved words', () => {
    const { level, state } = createEngineFixture();

    const card = selectGameViewModel(state, level).tableauColumns[0].cards.at(-1);

    expect(card).toMatchObject({ kind: 'category', stackMark: false });
  });

  it('says when the player is stuck and can send back', () => {
    const stuck = createStuckFixture();
    const initial = createFixture(STUCK_SPEC);

    expect(selectGameViewModel(stuck.state, stuck.level)).toMatchObject({
      isStuck: true,
      canSendBack: true,
    });
    expect(selectGameViewModel(initial.state, initial.level)).toMatchObject({
      isStuck: false,
      canSendBack: false,
    });
  });
});

describe('selectGameViewModel Send back targets (docs/game-rules.md §12.2)', () => {
  const targets = (state: GameState, sendBackPicking: boolean) => {
    const { level } = createStuckFixture();
    return selectGameViewModel(state, level, { sendBackPicking }).foundationSlots.map(
      (slot) => slot.sendBackTarget,
    );
  };

  /** Stuck, with slot 0 occupied by Colors and slot 1 empty. */
  function stuckWithAnEmptySlot(): GameState {
    const { state } = createStuckFixture();
    return {
      ...state,
      tableau: [[cardId(DOG)], [cardId(TULIP)]],
      drawPile: [],
      foundation: [...state.foundation, createEmptyFoundationSlot()],
    };
  }

  it('marks only occupied slots, and only while picking', () => {
    const state = stuckWithAnEmptySlot();

    expect(targets(state, true)).toEqual([true, false]);
    expect(targets(state, false)).toEqual([false, false]);
  });

  it('marks no slot when the game is not stuck', () => {
    const state = { ...stuckWithAnEmptySlot(), drawPile: [cardId(APPLE)], tableau: [[], []] };

    expect(targets(state, true)).toEqual([false, false]);
  });
});
