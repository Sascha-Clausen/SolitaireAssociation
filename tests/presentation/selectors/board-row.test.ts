import { DEFAULT_PLAYER_SETTINGS } from '@/application/player-settings/player-settings';
import { en } from '@/presentation/i18n/strings-en';
import { selectBoardRow, selectDragHelpRow } from '@/presentation/selectors/options-view-model';

const withBoard = (boardStyle: 'auto' | '3d' | 'classic') => ({
  ...DEFAULT_PLAYER_SETTINGS,
  boardStyle,
});

describe('selectBoardRow', () => {
  it('shows Auto by default, with only + available', () => {
    expect(selectBoardRow(DEFAULT_PLAYER_SETTINGS, en)).toEqual({
      label: 'Board',
      valueText: 'Auto',
      canDecrement: false,
      canIncrement: true,
    });
  });

  it('shows 3D in the middle, with both steppers available', () => {
    expect(selectBoardRow(withBoard('3d'), en)).toMatchObject({
      valueText: '3D',
      canDecrement: true,
      canIncrement: true,
    });
  });

  it('shows Classic last, with only − available', () => {
    expect(selectBoardRow(withBoard('classic'), en)).toMatchObject({
      valueText: 'Classic',
      canDecrement: true,
      canIncrement: false,
    });
  });
});

describe('selectDragHelpRow', () => {
  it('is On by default, with only − available', () => {
    expect(selectDragHelpRow(DEFAULT_PLAYER_SETTINGS, en)).toEqual({
      label: 'Drag help',
      valueText: 'On',
      canDecrement: true,
      canIncrement: false,
    });
  });

  it('is Off with only + available', () => {
    expect(
      selectDragHelpRow({ ...DEFAULT_PLAYER_SETTINGS, dragHelpEnabled: false }, en),
    ).toMatchObject({ valueText: 'Off', canDecrement: false, canIncrement: true });
  });
});
