import type { GameAction } from '@/domain/models/game-action';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameState } from '@/domain/services/game-state-validator';
import { validateGameAction } from '@/domain/services/move-validator';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { deepFreeze } from '@tests/support/fixtures/deep-freeze';
import { cardId } from '@tests/support/fixtures/engine';
import {
  BLUE,
  CAT,
  CHAIN_SOLUTION,
  CHAIN_SPEC,
  COLORS,
  DOG,
  FLOWERS,
  PETS,
  RED,
  ROSE,
  TULIP,
  createLockFixture,
} from '@tests/support/fixtures/locks';

describe('a scripted level with a chain of locks', () => {
  it('keeps every state valid and charges one move per player action', () => {
    const { level, state: initial } = createLockFixture(CHAIN_SPEC);
    let state = deepFreeze(initial);

    for (const action of CHAIN_SOLUTION) {
      const validated = validateGameAction(state, action);
      if (!validated.ok) {
        throw new Error(`Scripted action rejected: ${validated.rejection.code}`);
      }

      const movesBefore = state.movesRemaining;
      state = deepFreeze(gameReducer(state, validated.action).state);

      expect(state.movesRemaining).toBe(movesBefore - 1);
      expect(validateGameState(JSON.parse(JSON.stringify(state)), level).ok).toBe(true);
    }

    expect(state.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
    expect(state.collectedKeyIds).toEqual([ROSE, CAT]);
  });

  it('blocks both locked columns until their keys are in', () => {
    const { state } = createLockFixture(CHAIN_SPEC);

    for (const [columnIndex, lock] of [
      [0, COLORS],
      [1, PETS],
    ] as const) {
      expect(
        validateGameAction(state, {
          type: 'ACTIVATE_CATEGORY',
          cardId: cardId(lock),
          slotIndex: 0,
        }),
      ).toMatchObject({ ok: false, rejection: { code: 'CARD_NOT_ACCESSIBLE' } });
      expect(
        validateGameAction(state, {
          type: 'MOVE_TABLEAU_STACK',
          fromColumnIndex: columnIndex,
          cardId: cardId(lock),
          toColumnIndex: 3,
        }),
      ).toMatchObject({
        ok: false,
        rejection: { code: 'CARD_LOCKED', lockedCardId: cardId(lock) },
      });
    }
  });
});
