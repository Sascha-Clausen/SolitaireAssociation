import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameAction } from '@/domain/services/move-validator';
import { cardId, createRecycleFixture, wordCardId } from '@tests/support/fixtures/engine';

const alpha = cardId(wordCardId('letters', 'Alpha'));
const bravo = cardId(wordCardId('letters', 'Bravo'));
const charlie = cardId(wordCardId('letters', 'Charlie'));

function apply(state: GameState, action: GameAction): GameState {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    throw new Error(`Action rejected: ${validation.rejection.code}`);
  }
  return gameReducer(state, validation.action).state;
}

function drawAll(state: GameState, times: number): GameState {
  let current = state;
  for (let index = 0; index < times; index += 1) {
    current = apply(current, { type: 'DRAW_CARD' });
  }
  return current;
}

describe('recycling order', () => {
  it('repeats the draw sequence A, B, C after recycling', () => {
    const { state } = createRecycleFixture();

    expect(state.drawPile).toEqual([alpha, bravo, charlie]);

    const afterFirstPass = drawAll(state, 3);

    expect(afterFirstPass.drawPile).toEqual([]);
    expect(afterFirstPass.wastePile).toEqual([charlie, bravo, alpha]);

    const recycled = apply(afterFirstPass, { type: 'RECYCLE_WASTE' });

    expect(recycled.drawPile).toEqual([alpha, bravo, charlie]);
    expect(recycled.wastePile).toEqual([]);
    expect(recycled.cards[alpha].faceUp).toBe(false);
    expect(recycled.cards[bravo].faceUp).toBe(false);
    expect(recycled.cards[charlie].faceUp).toBe(false);

    const afterSecondPass = drawAll(recycled, 3);

    expect(afterSecondPass.wastePile).toEqual([charlie, bravo, alpha]);
  });

  it('costs one move per draw and one move to recycle', () => {
    const { state } = createRecycleFixture();
    const afterFirstPass = drawAll(state, 3);
    const recycled = apply(afterFirstPass, { type: 'RECYCLE_WASTE' });

    expect(state.movesRemaining).toBe(20);
    expect(afterFirstPass.movesRemaining).toBe(17);
    expect(recycled.movesRemaining).toBe(16);
  });

  it('rejects recycling before the draw pile is exhausted', () => {
    const { state } = createRecycleFixture();
    const result = validateGameAction(state, { type: 'RECYCLE_WASTE' });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.rejection.code).toBe('DRAW_PILE_NOT_EMPTY');
    }
  });
});
