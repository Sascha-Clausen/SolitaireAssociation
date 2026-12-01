import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { initializeGameState } from '@/domain/services/game-initializer';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameState } from '@/domain/services/game-state-validator';
import { validateGameAction } from '@/domain/services/move-validator';

export type ShippedLevelSolution = {
  readonly actions: readonly GameAction[];
  readonly finalState: GameState;
};

const FOUNDATION_SLOT = 0;

function applyOrThrow(level: LevelDefinition, state: GameState, action: GameAction): GameState {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    throw new Error(
      `Scripted ${action.type} was rejected with ${validation.rejection.code}: ${validation.rejection.message}`,
    );
  }

  const nextState = gameReducer(state, validation.action).state;
  const stateValidation = validateGameState(nextState, level);
  if (!stateValidation.ok) {
    throw new Error(
      `Scripted ${action.type} produced an invalid state: ${JSON.stringify(stateValidation.issues)}`,
    );
  }

  return nextState;
}

/**
 * Builds the deterministic winning line for the shipped level shape.
 *
 * Every shipped level starts with each category card on top of a column that contains two of its
 * words. The remaining two words for each category sit together at the top of the draw pile in
 * category order. The solution activates a category, assigns its tableau words, then draws and
 * assigns its remaining words before moving to the next category. The shared foundation slot is
 * reused after each category completes.
 *
 * This is a script, not a search: if a level stops matching the expected shape the test fails on
 * the first rejected action instead of silently finding another path.
 */
export function buildShippedLevelSolution(level: LevelDefinition): ShippedLevelSolution {
  const actions: GameAction[] = [];
  let state = initializeGameState(level);

  for (const category of level.categories) {
    const categoryCard = level.cards.find(
      (card) => card.type === 'category' && card.categoryId === category.id,
    );
    if (!categoryCard) {
      throw new Error(`Category "${category.id}" has no category card.`);
    }

    const columnIndex = state.tableau.findIndex(
      (column) => column[column.length - 1] === categoryCard.id,
    );
    if (columnIndex === -1) {
      throw new Error(`Category card "${categoryCard.id}" is not on top of a tableau column.`);
    }

    const activate: GameAction = {
      type: 'ACTIVATE_CATEGORY',
      cardId: categoryCard.id,
      slotIndex: FOUNDATION_SLOT,
    };
    actions.push(activate);
    state = applyOrThrow(level, state, activate);

    // The words under the category card flip one at a time as each previous card leaves.
    while (state.tableau[columnIndex].length > 0) {
      const wordId = state.tableau[columnIndex][state.tableau[columnIndex].length - 1];
      const word = state.cards[wordId];
      if (word.categoryId !== category.id) {
        throw new Error(`Unexpected word "${wordId}" in the "${category.id}" column.`);
      }

      const assign: GameAction = {
        type: 'ASSIGN_WORD',
        cardId: wordId,
        slotIndex: FOUNDATION_SLOT,
      };
      actions.push(assign);
      state = applyOrThrow(level, state, assign);
    }

    // The category's remaining words are grouped at the top of the draw pile.
    while (state.drawPile.length > 0) {
      const nextId = state.drawPile[state.drawPile.length - 1];
      const nextCard = state.cards[nextId];
      if (nextCard.categoryId !== category.id) {
        break;
      }

      const draw: GameAction = { type: 'DRAW_CARD' };
      actions.push(draw);
      state = applyOrThrow(level, state, draw);

      const assign: GameAction = {
        type: 'ASSIGN_WORD',
        cardId: nextId,
        slotIndex: FOUNDATION_SLOT,
      };
      actions.push(assign);
      state = applyOrThrow(level, state, assign);
    }
  }

  return { actions, finalState: state };
}
