import type { GameSaveV2 } from '@/application/ports/game-repository';
import { GAME_STATUS, type GameStatus } from '@/domain/value-objects/game-status';
import { de } from '@/presentation/i18n/strings-de';
import { en } from '@/presentation/i18n/strings-en';
import { selectDifficultyPickerViewModel } from '@/presentation/selectors/difficulty-picker-view-model';
import { freshSave } from '@tests/support/fixtures/generation';

function withStatus(save: GameSaveV2, status: GameStatus): GameSaveV2 {
  return { ...save, state: { ...save.state, status } };
}

describe('selectDifficultyPickerViewModel', () => {
  it('lists the three difficulties in order and offers no Continue without a save', () => {
    expect(selectDifficultyPickerViewModel(null, en)).toEqual({
      continueItem: null,
      options: [
        { difficulty: 'easy', name: 'Easy', columnCount: 4 },
        { difficulty: 'medium', name: 'Medium', columnCount: 5 },
        { difficulty: 'hard', name: 'Hard', columnCount: 6 },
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

      expect(selectDifficultyPickerViewModel(save, en).continueItem).toEqual({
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
  ])('offers no Continue for $saved', ({ save }) => {
    expect(selectDifficultyPickerViewModel(save(), en).continueItem).toBeNull();
  });

  it('names the difficulties and the game to continue in the language of the strings', () => {
    const viewModel = selectDifficultyPickerViewModel(freshSave(7, 'hard'), de);

    expect(viewModel.options.map((option) => option.name)).toEqual(['Leicht', 'Mittel', 'Schwer']);
    expect(viewModel.continueItem).toEqual({ levelId: 'gen-hard-7', name: 'Schwer' });
  });

  it('names a continued game by its level ID, whatever name the save holds', () => {
    const save = freshSave(7, 'easy');
    const renamed = { ...save, level: { ...save.level, name: 'Old English name' } };

    expect(selectDifficultyPickerViewModel(renamed, de).continueItem?.name).toBe('Leicht');
  });
});
