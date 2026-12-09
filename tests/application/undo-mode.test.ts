import type { GameState } from '@/domain/models/game-state';
import { GAME_STATUS, type GameStatus } from '@/domain/value-objects/game-status';
import { canUndo, undoneMovesRemaining, type UndoMode } from '@/application/undo-mode';
import { createEngineFixture } from '@tests/support/fixtures/engine';

function withStatus(status: GameStatus): GameState {
  return { ...createEngineFixture().state, status };
}

describe('undo mode', () => {
  describe.each<UndoMode>(['charge', 'refund'])('in %s mode', (mode) => {
    it('needs a snapshot', () => {
      expect(canUndo(mode, withStatus(GAME_STATUS.PLAYING), 0)).toBe(false);
    });

    it('allows undo while playing', () => {
      expect(canUndo(mode, withStatus(GAME_STATUS.PLAYING), 1)).toBe(true);
    });

    it('refuses undo once the level is completed', () => {
      expect(canUndo(mode, withStatus(GAME_STATUS.LEVEL_COMPLETED), 1)).toBe(false);
    });
  });

  it('charge mode refuses undo out of moves', () => {
    expect(canUndo('charge', withStatus(GAME_STATUS.OUT_OF_MOVES), 1)).toBe(false);
  });

  it('refund mode allows undo out of moves', () => {
    expect(canUndo('refund', withStatus(GAME_STATUS.OUT_OF_MOVES), 1)).toBe(true);
  });

  it('charge mode keeps the undone move spent', () => {
    expect(undoneMovesRemaining('charge', 7)).toBe(7);
  });

  it('refund mode gives the undone move back', () => {
    expect(undoneMovesRemaining('refund', 7)).toBe(8);
  });
});
