import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import { deepClone, deepFreeze } from '@tests/support/fixtures/deep-freeze';
import {
  cardId,
  createEngineFixture,
  engineSolution,
  wordCardId,
} from '@tests/support/fixtures/engine';

describe('engine immutability', () => {
  it('does not mutate a deeply frozen state across a full game', () => {
    const { state: initial } = createEngineFixture();
    let state = deepFreeze(initial);

    for (const action of engineSolution()) {
      const frozenAction = deepFreeze(action);
      const snapshot = deepClone(state);
      const validation = validateGameAction(state, frozenAction);

      expect(validation.ok).toBe(true);
      if (!validation.ok) {
        throw new Error(`Scripted action rejected: ${validation.rejection.code}`);
      }

      const frozenValidated = deepFreeze(validation.action);
      const result = gameReducer(state, frozenValidated);

      expect(state).toEqual(snapshot);
      expect(result.state).not.toBe(state);
      state = deepFreeze(result.state);
    }
  });

  it('does not mutate a deeply frozen state when an action is rejected', () => {
    const { state } = createEngineFixture();
    const frozen = deepFreeze(state);
    const snapshot = deepClone(frozen);

    const result = validateGameAction(frozen, {
      type: 'ACTIVATE_CATEGORY',
      cardId: cardId(wordCardId('flowers', 'Tulip')),
      slotIndex: 0,
    });

    expect(result.ok).toBe(false);
    expect(frozen).toEqual(snapshot);
  });
});
