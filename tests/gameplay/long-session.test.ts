import { createGameSession } from '@/application/game-session';
import type { GameAction } from '@/domain/models/game-action';
import { validateGameState } from '@/domain/services/game-state-validator';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { createEngineFixture } from '@tests/support/fixtures/engine';
import {
  InMemoryGameRepository,
  InMemoryLevelRepository,
  InMemoryProgressRepository,
  InMemoryWordBankRepository,
} from '@tests/support/fakes/in-memory-repositories';
import { TEST_WORD_BANK } from '@tests/support/fixtures/word-bank';

jest.setTimeout(30000);

describe('long gameplay session', () => {
  it('keeps every invariant through 200 draw and recycle actions', async () => {
    const { level } = createEngineFixture();
    const games = new InMemoryGameRepository();
    const session = createGameSession({
      levels: new InMemoryLevelRepository([level]),
      games,
      progress: new InMemoryProgressRepository(),
      wordBank: new InMemoryWordBankRepository(TEST_WORD_BANK),
    });
    let state = (await session.load(level.id)).state;
    let applied = 0;

    for (let index = 0; index < 200; index += 1) {
      if (state.drawPile.length === 0 && state.wastePile.length === 0) {
        break;
      }

      if (state.status === GAME_STATUS.OUT_OF_MOVES) {
        state = (await session.grantAdditionalMoves(5)).state;
        continue;
      }

      const action: GameAction =
        state.drawPile.length > 0 ? { type: 'DRAW_CARD' } : { type: 'RECYCLE_WASTE' };
      const result = await session.dispatch(action);

      expect(result.rejection).toBeNull();
      state = result.state;
      applied += 1;
      expect(validateGameState(state, level).ok).toBe(true);
    }

    expect(applied).toBeGreaterThan(100);
    expect(games.saveCount).toBeGreaterThan(0);
  });
});
