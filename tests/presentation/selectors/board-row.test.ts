import { DEFAULT_PLAYER_SETTINGS } from '@/application/player-settings/player-settings';
import { selectBoardRow } from '@/presentation/selectors/options-view-model';

const withBoard = (boardStyle: 'auto' | '3d' | 'classic') => ({
  ...DEFAULT_PLAYER_SETTINGS,
  boardStyle,
});

describe('selectBoardRow', () => {
  it('shows Auto by default, with only + available', () => {
    expect(selectBoardRow(DEFAULT_PLAYER_SETTINGS)).toEqual({
      label: 'Board',
      valueText: 'Auto',
      canDecrement: false,
      canIncrement: true,
    });
  });

  it('shows 3D in the middle, with both steppers available', () => {
    expect(selectBoardRow(withBoard('3d'))).toMatchObject({
      valueText: '3D',
      canDecrement: true,
      canIncrement: true,
    });
  });

  it('shows Classic last, with only − available', () => {
    expect(selectBoardRow(withBoard('classic'))).toMatchObject({
      valueText: 'Classic',
      canDecrement: true,
      canIncrement: false,
    });
  });
});
