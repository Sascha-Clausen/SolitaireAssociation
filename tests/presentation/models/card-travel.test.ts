import fc from 'fast-check';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import type { CardId } from '@/domain/value-objects/card-id';
import { planCardTravel, type PlannedTravel } from '@/presentation/models/card-travel';
import {
  cardId,
  categoryCardId,
  createEngineFixture,
  createFixture,
  createRecycleFixture,
  engineSolution,
  wordCardId,
} from '@tests/support/fixtures/engine';

const FLOWERS = cardId(categoryCardId('flowers'));
const TULIP = cardId(wordCardId('flowers', 'Tulip'));
const ROSE = cardId(wordCardId('flowers', 'Rose'));
const RED = cardId(wordCardId('colors', 'Red'));

function apply(state: GameState, action: GameAction): GameState {
  const checked = validateGameAction(state, action);
  if (!checked.ok) {
    throw new Error(`Illegal test action: ${JSON.stringify(action)}`);
  }
  return gameReducer(state, checked.action).state;
}

/** The engine solution's states: index 0 is the deal, index n the state after n actions. */
function solutionStates(): GameState[] {
  return engineSolution().reduce<GameState[]>(
    (states, action) => [...states, apply(states[states.length - 1], action)],
    [createEngineFixture().state],
  );
}

const card = (id: CardId) => ({ kind: 'card', cardId: id }) as const;
const slot = (slotIndex: number) => ({ kind: 'slot', slotIndex }) as const;
const PILE = { kind: 'drawPile' } as const;

describe('planCardTravel', () => {
  const states = solutionStates();

  it('flies an activated category into its slot, and back on undo', () => {
    expect(planCardTravel(states[0], states[1], 0)).toEqual([
      expect.objectContaining({
        cardIds: [FLOWERS],
        from: card(FLOWERS),
        to: slot(0),
        turn: 'none',
        hidesSlot: 0,
        landing: 'settle',
      }),
    ]);
    expect(planCardTravel(states[1], states[0], null)).toEqual([
      expect.objectContaining({ cardIds: [FLOWERS], from: slot(0), to: card(FLOWERS) }),
    ]);
  });

  it('flies a word to its slot and leaves the category there', () => {
    const [travel, ...rest] = planCardTravel(states[1], states[2], 0);
    expect(rest).toEqual([]);
    expect(travel).toMatchObject({ cardIds: [TULIP], from: card(TULIP), to: slot(0) });
    expect(travel.hidesSlot).toBeUndefined();
    expect(travel.landing).toBe('fade');
  });

  it('plans nothing for a draw, and flies an undone draw back under its back', () => {
    expect(planCardTravel(states[2], states[3], null, true)).toEqual([]);
    expect(planCardTravel(states[3], states[2], null)).toEqual([
      expect.objectContaining({ cardIds: [ROSE], from: card(ROSE), to: PILE, turn: 'toBack' }),
    ]);
  });

  it('flies the last word to the slot of its completed category, and back on undo', () => {
    expect(planCardTravel(states[3], states[4], 0)).toEqual([
      expect.objectContaining({ cardIds: [ROSE], from: card(ROSE), to: slot(0) }),
    ]);
    expect(planCardTravel(states[4], states[3], null)).toEqual([
      expect.objectContaining({ cardIds: [ROSE], from: slot(0), to: card(ROSE) }),
    ]);
  });

  it('flies a card between columns', () => {
    expect(planCardTravel(states[4], states[5], null)).toEqual([
      expect.objectContaining({ cardIds: [RED], from: card(RED), to: card(RED) }),
    ]);
  });

  it('flies a stack as one piece, bottom to top', () => {
    const { state } = createFixture({
      categories: [{ id: 'a', name: 'A', words: ['One', 'Two'] }],
      tableau: [[wordCardId('a', 'One'), wordCardId('a', 'Two')], []],
      drawPile: [categoryCardId('a')],
      faceUp: { [wordCardId('a', 'One')]: true },
    });
    const one = cardId(wordCardId('a', 'One'));
    const two = cardId(wordCardId('a', 'Two'));
    const moved = apply(state, {
      type: 'MOVE_TABLEAU_STACK',
      fromColumnIndex: 0,
      cardId: one,
      toColumnIndex: 1,
    });

    expect(planCardTravel(state, moved, null)).toEqual([
      expect.objectContaining({ cardIds: [one, two], from: card(one), to: card(one) }),
    ]);
  });

  it('flies a category that completes at once into the slot of the action', () => {
    const { state } = createFixture({
      categories: [
        { id: 'a', name: 'A', words: ['One'] },
        { id: 'b', name: 'B', words: ['Two'] },
      ],
      tableau: [[wordCardId('a', 'One'), categoryCardId('a')], [categoryCardId('b')]],
      drawPile: [wordCardId('b', 'Two')],
      faceUp: { [wordCardId('a', 'One')]: true },
    });
    const done = apply(state, {
      type: 'ACTIVATE_CATEGORY',
      cardId: cardId(categoryCardId('a')),
      slotIndex: 1,
    });

    expect(planCardTravel(state, done, 1)).toEqual([
      expect.objectContaining({
        cardIds: [cardId(wordCardId('a', 'One')), cardId(categoryCardId('a'))],
        to: slot(1),
        hidesSlot: 1,
        landing: 'stay',
      }),
    ]);
    // Undone, no slot is known.
    expect(planCardTravel(done, state, null)).toEqual([]);
  });

  it.each([1, 2, 5])('turns %i recycled cards onto the draw pile, newest first', (count) => {
    const words = Array.from({ length: count }, (_, index) => `W${index}`);
    let { state } = createFixture({
      categories: [{ id: 'a', name: 'A', words: [...words, 'Last'] }],
      tableau: [[wordCardId('a', 'Last'), categoryCardId('a')]],
      drawPile: words.map((word) => wordCardId('a', word)),
    });
    for (let index = 0; index < count; index += 1) {
      state = apply(state, { type: 'DRAW_CARD' });
    }
    const recycled = apply(state, { type: 'RECYCLE_WASTE' });
    const shown = state.wastePile.slice(-3);

    const flights = planCardTravel(state, recycled, null);
    expect(flights.map((flight) => flight.cardIds[0])).toEqual(shown);
    expect(flights.map((flight) => flight.delayMs)).toEqual(
      shown.map((_, i) => (shown.length - 1 - i) * 40),
    );
    for (const flight of flights) {
      expect(flight).toMatchObject({ to: PILE, turn: 'toBack', durationMs: 260 });
    }

    const undone = planCardTravel(recycled, state, null);
    expect(undone.map((flight) => flight.cardIds[0])).toEqual(shown);
    for (const flight of undone) {
      expect(flight).toMatchObject({ from: PILE, turn: 'toFace' });
    }
  });

  it('slides a sent-back category under the draw pile, and back on undo', () => {
    const active = states[1];
    const sentBack: GameState = {
      ...active,
      drawPile: [FLOWERS, ...active.drawPile],
      foundation: active.foundation.map((entry, index) =>
        index === 0 ? { ...entry, categoryCardId: null, assignedWordIds: [] } : entry,
      ),
    };

    expect(planCardTravel(active, sentBack, null)).toEqual([
      expect.objectContaining({
        cardIds: [FLOWERS],
        from: slot(0),
        to: PILE,
        turn: 'toBack',
        under: true,
      }),
    ]);
    expect(planCardTravel(sentBack, active, null)[0].landing).toBe('stay');
    expect(planCardTravel(sentBack, active, null)).toEqual([
      expect.objectContaining({
        from: PILE,
        to: slot(0),
        turn: 'toFace',
        hidesSlot: 0,
        under: true,
      }),
    ]);
  });

  it('plans nothing when nothing changed its place', () => {
    const { state } = createRecycleFixture();
    expect(planCardTravel(state, state, null)).toEqual([]);
  });

  it('never puts a card into two flights, and lands every card where it is afterwards', () => {
    const actionsOf = (state: GameState): GameAction[] => {
      const columns = state.tableau.map((_, index) => index);
      const slots = state.foundation.map((_, index) => index);
      const actions: GameAction[] = [
        { type: 'DRAW_CARD' },
        { type: 'RECYCLE_WASTE' },
        ...columns.map((toColumnIndex): GameAction => ({
          type: 'MOVE_WASTE_TO_TABLEAU',
          toColumnIndex,
        })),
      ];
      for (const id of Object.keys(state.cards) as CardId[]) {
        for (const slotIndex of slots) {
          actions.push({ type: 'ACTIVATE_CATEGORY', cardId: id, slotIndex });
          actions.push({ type: 'ASSIGN_WORD', cardId: id, slotIndex });
        }
        for (const toColumnIndex of columns) {
          for (const fromColumnIndex of columns) {
            actions.push({
              type: 'MOVE_TABLEAU_STACK',
              cardId: id,
              fromColumnIndex,
              toColumnIndex,
            });
          }
        }
      }
      return actions.filter((action) => validateGameAction(state, action).ok);
    };

    fc.assert(
      fc.property(fc.array(fc.nat(), { maxLength: 25 }), (choices) => {
        let { state } = createEngineFixture();
        for (const choice of choices) {
          const legal = actionsOf(state);
          if (legal.length === 0) {
            break;
          }
          const action = legal[choice % legal.length];
          const next = apply(state, action);
          const actionSlot = 'slotIndex' in action ? action.slotIndex : null;
          expectSound(planCardTravel(state, next, actionSlot), next);
          expectSound(planCardTravel(next, state, null), state);
          state = next;
        }
      }),
      { numRuns: 40 },
    );
  });
});

function expectSound(flights: readonly PlannedTravel[], after: GameState): void {
  const ids = flights.flatMap((flight) => flight.cardIds);
  expect(new Set(ids).size).toBe(ids.length);
  for (const flight of flights) {
    for (const id of flight.cardIds) {
      const { to } = flight;
      if (to.kind === 'drawPile') {
        expect(after.drawPile).toContain(id);
      } else if (to.kind === 'card') {
        expect([...after.tableau.flat(), ...after.wastePile]).toContain(id);
      } else {
        const entry = after.foundation[to.slotIndex];
        expect([entry.categoryCardId, ...entry.assignedWordIds, ...after.removedCardIds]).toContain(
          id,
        );
      }
    }
  }
}
