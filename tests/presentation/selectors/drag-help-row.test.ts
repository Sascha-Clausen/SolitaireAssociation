import { DEFAULT_PLAYER_SETTINGS } from '@/application/player-settings/player-settings';
import { en } from '@/presentation/i18n/strings-en';
import { selectDragHelpRow } from '@/presentation/selectors/options-view-model';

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
