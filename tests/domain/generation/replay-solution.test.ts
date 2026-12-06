import { replaySolution } from '@/domain/generation/replay-solution';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import {
  createEngineFixture,
  createFixture,
  ENGINE_SPEC,
  engineSolution,
} from '@tests/support/fixtures/engine';

describe('replaySolution', () => {
  it('accepts a solution that completes the level within its budget', () => {
    const { level } = createEngineFixture();
    const result = replaySolution(level, engineSolution());

    expect(result.ok).toBe(true);
    expect(result.ok && result.state.status).toBe(GAME_STATUS.LEVEL_COMPLETED);
    expect(result.ok && result.movesUsed).toBe(engineSolution().length);
  });

  it('rejects an action the engine does not accept, naming it', () => {
    const { level } = createEngineFixture();
    const solution = engineSolution();
    const broken = [...solution.slice(0, 2), solution[3], ...solution.slice(4)];

    expect(replaySolution(level, broken)).toEqual({
      ok: false,
      reason: 'ACTION_REJECTED',
      actionIndex: 2,
      rejectionCode: 'CARD_NOT_ACCESSIBLE',
    });
  });

  it('rejects a solution that leaves the level unfinished', () => {
    const { level } = createEngineFixture();

    expect(replaySolution(level, engineSolution().slice(0, -1))).toEqual({
      ok: false,
      reason: 'NOT_COMPLETED',
    });
  });

  it('rejects a solution longer than the move budget', () => {
    const { level } = createFixture({ ...ENGINE_SPEC, moves: engineSolution().length - 1 });

    expect(replaySolution(level, engineSolution())).toEqual({
      ok: false,
      reason: 'ACTION_REJECTED',
      actionIndex: engineSolution().length - 1,
      rejectionCode: 'OUT_OF_MOVES',
    });
  });

  it('rejects granted moves', () => {
    const { level } = createEngineFixture();

    expect(
      replaySolution(level, [{ type: 'GRANT_MOVES', amount: 5 }, ...engineSolution()]),
    ).toEqual({
      ok: false,
      reason: 'GRANT_MOVES_NOT_ALLOWED',
      actionIndex: 0,
    });
  });
});
