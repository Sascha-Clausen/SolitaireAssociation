import fc from 'fast-check';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { collectActiveCardIds } from '@/domain/rules/accessibility';
import { gameReducer } from '@/domain/services/game-reducer';
import { initializeGameState } from '@/domain/services/game-initializer';
import { validateGameState } from '@/domain/services/game-state-validator';
import { validateGameAction } from '@/domain/services/move-validator';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { deepClone, deepFreeze } from '@tests/support/fixtures/deep-freeze';
import {
  categoryCardId,
  createFixture,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';

const PROPERTY_SPEC: LevelSpec = {
  id: 'level-property',
  moves: 20,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [
    [wordCardId('flowers', 'Tulip'), categoryCardId('flowers')],
    [wordCardId('pets', 'Dog'), categoryCardId('pets')],
    [],
  ],
  drawPile: [wordCardId('flowers', 'Rose'), wordCardId('pets', 'Cat')],
};

function gameActionArbitrary(level: LevelDefinition): fc.Arbitrary<GameAction> {
  const cardIds = level.cards.map((card) => card.id);
  const columnIndex = fc.integer({ min: 0, max: level.tableau.length });
  const slotIndex = fc.integer({ min: 0, max: level.foundationSlots });
  const anyCard = fc.constantFrom(...cardIds);

  return fc.oneof(
    fc.constant<GameAction>({ type: 'DRAW_CARD' }),
    fc.constant<GameAction>({ type: 'RECYCLE_WASTE' }),
    fc.record({
      type: fc.constant('MOVE_TABLEAU_STACK' as const),
      fromColumnIndex: columnIndex,
      cardId: anyCard,
      toColumnIndex: columnIndex,
    }),
    fc.record({
      type: fc.constant('MOVE_WASTE_TO_TABLEAU' as const),
      toColumnIndex: columnIndex,
    }),
    fc.record({
      type: fc.constant('ACTIVATE_CATEGORY' as const),
      cardId: anyCard,
      slotIndex,
    }),
    fc.record({
      type: fc.constant('ASSIGN_WORD' as const),
      cardId: anyCard,
      slotIndex,
    }),
    fc.record({
      type: fc.constant('GRANT_MOVES' as const),
      amount: fc.integer({ min: -1, max: 6 }),
    }),
  );
}

function assertCardConservation(state: GameState, level: LevelDefinition): void {
  const active = collectActiveCardIds(state);
  const removed = state.removedCardIds;

  expect(active.length + removed.length).toBe(level.cards.length);
  expect(new Set([...active, ...removed]).size).toBe(level.cards.length);

  for (const cardId of active) {
    expect(removed).not.toContain(cardId);
  }

  for (const categoryId of state.completedCategoryIds) {
    const categoryCards = level.cards.filter((card) => card.categoryId === categoryId);
    for (const card of categoryCards) {
      expect(active).not.toContain(card.id);
    }
  }
}

function candidateActions(level: LevelDefinition): GameAction[] {
  const actions: GameAction[] = [
    { type: 'DRAW_CARD' },
    { type: 'RECYCLE_WASTE' },
    { type: 'GRANT_MOVES', amount: 5 },
  ];

  for (let toColumnIndex = 0; toColumnIndex < level.tableau.length; toColumnIndex += 1) {
    actions.push({ type: 'MOVE_WASTE_TO_TABLEAU', toColumnIndex });
  }

  for (let fromColumnIndex = 0; fromColumnIndex < level.tableau.length; fromColumnIndex += 1) {
    for (const card of level.cards) {
      for (let toColumnIndex = 0; toColumnIndex < level.tableau.length; toColumnIndex += 1) {
        actions.push({
          type: 'MOVE_TABLEAU_STACK',
          fromColumnIndex,
          cardId: card.id,
          toColumnIndex,
        });
      }
    }
  }

  for (const card of level.cards) {
    for (let slotIndex = 0; slotIndex < level.foundationSlots; slotIndex += 1) {
      actions.push({ type: 'ACTIVATE_CATEGORY', cardId: card.id, slotIndex });
      actions.push({ type: 'ASSIGN_WORD', cardId: card.id, slotIndex });
    }
  }

  return actions;
}

describe('game engine properties', () => {
  it('preserves every invariant under arbitrary action sequences', () => {
    const { level } = createFixture(PROPERTY_SPEC);
    const arbitrary = gameActionArbitrary(level);

    fc.assert(
      fc.property(fc.array(arbitrary, { maxLength: 40 }), (actions) => {
        let state = deepFreeze(initializeGameState(level));

        for (const action of actions) {
          const snapshot = deepClone(state);
          const validation = validateGameAction(state, action);

          expect(state).toEqual(snapshot);

          if (!validation.ok) {
            expect(state).toEqual(snapshot);
            continue;
          }

          const result = gameReducer(state, validation.action);
          state = deepFreeze(result.state);

          expect(state.movesRemaining).toBeGreaterThanOrEqual(0);
          expect(validateGameState(state, level).ok).toBe(true);
          assertCardConservation(state, level);
        }
      }),
      { numRuns: 100 },
    );
  });

  it('preserves every invariant while playing only valid actions', () => {
    const { level } = createFixture(PROPERTY_SPEC);
    const candidates = candidateActions(level);

    fc.assert(
      fc.property(fc.array(fc.nat(), { maxLength: 40 }), (seeds) => {
        let state = deepFreeze(initializeGameState(level));

        for (const seed of seeds) {
          if (state.status === GAME_STATUS.LEVEL_COMPLETED) {
            break;
          }

          const valid: Array<
            Extract<ReturnType<typeof validateGameAction>, { ok: true }>['action']
          > = [];
          for (const action of candidates) {
            const validation = validateGameAction(state, action);
            if (validation.ok) {
              valid.push(validation.action);
            }
          }

          if (valid.length === 0) {
            break;
          }

          const chosen = valid[seed % valid.length];
          const result = gameReducer(state, chosen);
          state = deepFreeze(result.state);

          expect(state.movesRemaining).toBeGreaterThanOrEqual(0);
          expect(validateGameState(state, level).ok).toBe(true);
          assertCardConservation(state, level);
        }
      }),
      { numRuns: 40 },
    );
  });
});
