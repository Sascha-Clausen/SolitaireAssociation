import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { isStuck } from '@/domain/rules/stuck';
import { validateGameState } from '@/domain/services/game-state-validator';
import { cardId } from '@tests/support/fixtures/engine';
import { play } from '@tests/support/fixtures/locks';
import { ACTIVATE_COLORS, BLUE, COLORS, createStuckFixture } from '@tests/support/fixtures/stuck';

describe('sending a category back and taking it up again', () => {
  it('brings the card round through the draw pile with its words', () => {
    const fixture = createStuckFixture();
    const level: LevelDefinition = fixture.level;
    let state: GameState = fixture.state;

    const step = (next: GameState) => {
      expect(validateGameState(next, level).ok).toBe(true);
      state = next;
    };

    step(play(state, { type: 'SEND_BACK_CATEGORY', slotIndex: 0 }));
    for (let draw = 0; draw < 4; draw += 1) {
      step(play(state, { type: 'DRAW_CARD' }));
    }

    expect(state.wastePile.at(-1)).toBe(cardId(COLORS));
    expect(state.cards[cardId(COLORS)].faceUp).toBe(true);

    step(play(state, ACTIVATE_COLORS));

    expect(state.foundation[0]).toEqual({
      categoryCardId: cardId(COLORS),
      assignedWordIds: [cardId(BLUE)],
    });
    expect(state.savedWordIds).toEqual({});
    expect(isStuck(state)).toBe(true);
  });
});
