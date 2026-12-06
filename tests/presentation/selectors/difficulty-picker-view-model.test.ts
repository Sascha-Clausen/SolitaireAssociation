import type { GameSaveV2 } from '@/application/ports/game-repository';
import { initializeGameState } from '@/domain/services/game-initializer';
import { GAME_STATUS, type GameStatus } from '@/domain/value-objects/game-status';
import { selectDifficultyPickerViewModel } from '@/presentation/selectors/difficulty-picker-view-model';
import { freshSave } from '@tests/support/fixtures/generation';
import { createValidLevel } from '@tests/support/fixtures/levels';

function withStatus(save: GameSaveV2, status: GameStatus): GameSaveV2 {
  return { ...save, state: { ...save.state, status } };
}

function shippedSave(): GameSaveV2 {
  const level = createValidLevel();

  return { level, generation: null, state: initializeGameState(level) };
}

describe('selectDifficultyPickerViewModel', () => {
  it('lists the three difficulties in order and offers no Continue without a save', () => {
    expect(selectDifficultyPickerViewModel(null)).toEqual({
      continueItem: null,
      options: [
        { difficulty: 'easy', name: 'Easy', categoryCount: 5 },
        { difficulty: 'medium', name: 'Medium', categoryCount: 7 },
        { difficulty: 'hard', name: 'Hard', categoryCount: 9 },
      ],
    });
  });

  it.each([
    { status: GAME_STATUS.PLAYING, seed: 7, difficulty: 'hard' as const, name: 'Hard' },
    { status: GAME_STATUS.OUT_OF_MOVES, seed: 11, difficulty: 'medium' as const, name: 'Medium' },
  ])(
    'offers Continue for a generated game that is $status',
    ({ status, seed, difficulty, name }) => {
      const save = withStatus(freshSave(seed, difficulty), status);

      expect(selectDifficultyPickerViewModel(save).continueItem).toEqual({
        levelId: `gen-${difficulty}-${seed}`,
        name,
      });
    },
  );

  it.each([
    {
      saved: 'a completed generated game',
      save: () => withStatus(freshSave(7, 'easy'), GAME_STATUS.LEVEL_COMPLETED),
    },
    { saved: 'a shipped level in progress', save: shippedSave },
  ])('offers no Continue for $saved', ({ save }) => {
    expect(selectDifficultyPickerViewModel(save()).continueItem).toBeNull();
  });
});
