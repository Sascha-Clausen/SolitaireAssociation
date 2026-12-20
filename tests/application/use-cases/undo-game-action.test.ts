import { undoGameAction } from '@/application/use-cases/undo-game-action';
import type { UndoHistory } from '@/application/undo-history';
import type { UndoMode } from '@/application/undo-mode';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { gameReducer } from '@/domain/services/game-reducer';
import { validateGameState } from '@/domain/services/game-state-validator';
import { validateGameAction } from '@/domain/services/move-validator';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import {
  cardId,
  categoryCardId,
  createEngineFixture,
  engineSolution,
  wordCardId,
} from '@tests/support/fixtures/engine';
import { savedGame } from '@tests/support/fixtures/generation';
import {
  InMemoryGameRepository,
  RecordingLogger,
} from '@tests/support/fakes/in-memory-repositories';

function apply(state: GameState, action: GameAction): GameState {
  const validation = validateGameAction(state, action);
  if (!validation.ok) {
    throw new Error(`Test action rejected: ${validation.rejection.code}`);
  }
  return gameReducer(state, validation.action).state;
}

const ACTIVATE_FLOWERS: GameAction = {
  type: 'ACTIVATE_CATEGORY',
  cardId: cardId(categoryCardId('flowers')),
  slotIndex: 0,
};
const WRONG_RED: GameAction = {
  type: 'ASSIGN_WORD',
  cardId: cardId(wordCardId('colors', 'Red')),
  slotIndex: 0,
};

function setup() {
  const { level, state } = createEngineFixture();
  const games = new InMemoryGameRepository();
  const logger = new RecordingLogger();
  const game = { level, generation: savedGame(level).generation };
  const undo = (mode: UndoMode, current: GameState, history: UndoHistory) =>
    undoGameAction({ games, logger }, mode, game, current, history);
  return { level, state, games, logger, undo };
}

describe('undoGameAction', () => {
  describe.each<[UndoMode, number]>([
    ['charge', 0],
    ['refund', 1],
  ])('in %s mode', (mode, refund) => {
    it('does nothing and saves nothing with an empty history', async () => {
      const { state, games, undo } = setup();

      const { result, history } = await undo(mode, state, []);

      expect(result).toEqual({ state, outcome: null, rejection: null });
      expect(history).toEqual([]);
      expect(games.saveCount).toBe(0);
    });

    it.each<[string, number]>([
      ['an activation that flips a card', 0],
      ['a correct assignment', 1],
      ['a draw', 2],
      ['a completing assignment', 3],
      ['a tableau move', 4],
    ])('restores the board before %s', async (_name, index) => {
      const { state: initial, undo } = setup();
      const solution = engineSolution();
      const before = solution.slice(0, index).reduce(apply, initial);
      const after = apply(before, solution[index]);

      const { result, history } = await undo(mode, after, [before]);

      expect(result.state).toEqual({
        ...before,
        movesRemaining: after.movesRemaining + refund,
        status: GAME_STATUS.PLAYING,
      });
      expect(result.outcome).toBeNull();
      expect(result.rejection).toBeNull();
      expect(history).toEqual([]);
    });

    it('skips incorrect associations and keeps them spent', async () => {
      const { state: initial, undo } = setup();
      const activated = apply(initial, ACTIVATE_FLOWERS);
      const guessed = apply(apply(activated, WRONG_RED), WRONG_RED);

      const { result } = await undo(mode, guessed, [initial]);

      expect(result.state).toEqual({
        ...initial,
        movesRemaining: guessed.movesRemaining + refund,
      });
    });

    it('keeps the rest of the history', async () => {
      const { state: initial, undo } = setup();
      const activated = apply(initial, ACTIVATE_FLOWERS);
      const drawn = apply(activated, { type: 'DRAW_CARD' });

      const { history } = await undo(mode, drawn, [initial, activated]);

      expect(history).toEqual([initial]);
    });

    it('saves the restored state, which is a valid game state', async () => {
      const { level, state: initial, games, undo } = setup();
      const activated = apply(initial, ACTIVATE_FLOWERS);

      const { result } = await undo(mode, activated, [initial]);

      expect(games.saveCount).toBe(1);
      expect(games.saved).toEqual({
        level,
        generation: savedGame(level).generation,
        state: result.state,
      });
      expect(validateGameState(result.state, level).ok).toBe(true);
    });

    it('reports a failed save and keeps the undo', async () => {
      const { state: initial, games, logger, undo } = setup();
      const error = new Error('disk full');
      games.failSave = error;
      const activated = apply(initial, ACTIVATE_FLOWERS);

      const { result } = await undo(mode, activated, [initial]);

      expect(result.state.drawPile).toEqual(initial.drawPile);
      expect(result.state.foundation).toEqual(initial.foundation);
      expect(logger.warnings).toHaveLength(1);
      expect(logger.warnings[0]?.error).toBe(error);
    });

    it('refuses once the level is completed, without a save', async () => {
      const { state: initial, games, undo } = setup();
      const solution = engineSolution();
      const before = solution.slice(0, -1).reduce(apply, initial);
      const won = apply(before, solution[solution.length - 1]);
      expect(won.status).toBe(GAME_STATUS.LEVEL_COMPLETED);

      const { result, history } = await undo(mode, won, [before]);

      expect(result.state).toBe(won);
      expect(history).toEqual([before]);
      expect(games.saveCount).toBe(0);
    });
  });

  describe('out of moves', () => {
    function outOfMoves() {
      const fixture = setup();
      const before = { ...fixture.state, movesRemaining: 1 };
      const after = apply(before, ACTIVATE_FLOWERS);
      expect(after.status).toBe(GAME_STATUS.OUT_OF_MOVES);
      return { ...fixture, before, after };
    }

    it('charge mode refuses, without a save', async () => {
      const { before, after, games, undo } = outOfMoves();

      const { result, history } = await undo('charge', after, [before]);

      expect(result.state).toBe(after);
      expect(history).toEqual([before]);
      expect(games.saveCount).toBe(0);
    });

    it('refund mode returns to playing with one move', async () => {
      const { before, after, games, undo } = outOfMoves();

      const { result } = await undo('refund', after, [before]);

      expect(result.state).toEqual({ ...before, movesRemaining: 1, status: GAME_STATUS.PLAYING });
      expect(games.saveCount).toBe(1);
    });
  });
});
