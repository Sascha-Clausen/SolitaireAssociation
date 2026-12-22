import { DEFAULT_APP_OPTIONS } from '@/application/options/app-options';
import { DEFAULT_PLAYER_SETTINGS } from '@/application/player-settings/player-settings';
import { withLanguage } from '@/application/player-settings/player-settings';
import { de } from '@/presentation/i18n/strings-de';
import { en } from '@/presentation/i18n/strings-en';
import {
  selectLanguageRow,
  selectOptionsViewModel,
  selectWordBankRow,
} from '@/presentation/selectors/options-view-model';

describe('selectOptionsViewModel', () => {
  it('groups the options in six sections, in screen order', () => {
    const { sections } = selectOptionsViewModel(DEFAULT_APP_OPTIONS);

    expect(sections.map((section) => [section.title, section.rows.map((row) => row.key)])).toEqual([
      [
        'Generation',
        [
          'quickPlayTimeLimitMs',
          'customTimeLimitMs',
          'seedsPerRequest',
          'candidateLimit',
          'branchLimit',
          'unsolvedRank',
        ],
      ],
      ['Gameplay', ['associationCost', 'undoMode', 'undoDepth']],
      [
        'Drag',
        [
          'dragMinDistance',
          'dragSnapBackMs',
          'dragGhostScale',
          'dragThrowSpeed',
          'dragThrowAngle',
          'dragNearMiss',
          'dragThrowFlightMs',
          'dragTiltDegrees',
        ],
      ],
      ['Motion', ['joinAnimation', 'completeAnimation']],
      ['Board', ['boardStyle']],
      [
        'Sound',
        [
          'soundTap',
          'soundDraw',
          'soundPlace',
          'soundUndo',
          'soundThud',
          'soundRecycle',
          'soundSendBack',
          'soundRestart',
          'soundDeal',
          'soundError',
          'soundUnlock',
          'soundGrant',
          'soundCategory',
          'soundWin',
          'soundLose',
        ],
      ],
    ]);
  });

  it('labels each row and shows its value with a unit', () => {
    const rows = selectOptionsViewModel(DEFAULT_APP_OPTIONS).sections.flatMap(
      (section) => section.rows,
    );

    expect(rows.map((row) => [row.label, row.valueText])).toEqual([
      ['Quick play time limit', '3.0 s'],
      ['Custom time limit', '5 s'],
      ['Seeds per request', '50 seeds'],
      ['Candidate levels', '10 levels'],
      ['Solver branches', '10 branches'],
      ['Unsolved levels rank', 'Last'],
      ['Wrong association', 'Costs 1 move'],
      ['Undo', 'Charge (move stays spent)'],
      ['Undo depth', '50 moves'],
      ['Drag starts after', '7 pt'],
      ['Snap-back time', '180 ms'],
      ['Dragged card scale', '105%'],
      ['Throw speed', '900 pt/s'],
      ['Throw aim cone', '30°'],
      ['Near-miss reach', '1.0 card widths'],
      ['Throw flight time', '260 ms'],
      ['Drag tilt', '10°'],
      ['Word joins category', 'Dip and pop'],
      ['Category completes', 'Dip and pop'],
      ['Board', 'Classic'],
      ['Tap', 'Classic'],
      ['Draw', 'Classic'],
      ['Place', 'Classic'],
      ['Undo', 'Classic'],
      ['Thud', 'Classic'],
      ['Recycle', 'Classic'],
      ['Send back', 'Classic'],
      ['Restart', 'Classic'],
      ['Deal', 'Classic'],
      ['Error', 'Classic'],
      ['Unlock', 'Classic'],
      ['Grant', 'Classic'],
      ['Category', 'Classic'],
      ['Win', 'Classic'],
      ['Lose', 'Classic'],
    ]);
  });

  it('names the other choices and singular counts', () => {
    const rows = selectOptionsViewModel({
      ...DEFAULT_APP_OPTIONS,
      unsolvedRank: 'first',
      associationCost: 'free',
      undoMode: 'refund',
      joinAnimation: 'glow',
      completeAnimation: 'glow',
      boardStyle: '3d',
      soundSendBack: 'marimba',
      candidateLimit: 1,
      branchLimit: 1,
      undoDepth: 1,
      quickPlayTimeLimitMs: 1500,
    }).sections.flatMap((section) => section.rows);
    const text = Object.fromEntries(rows.map((row) => [row.key, row.valueText]));

    expect(text).toMatchObject({
      unsolvedRank: 'First',
      associationCost: 'Free',
      undoMode: 'Refund (move comes back)',
      joinAnimation: 'Gold glow',
      completeAnimation: 'Gold glow',
      boardStyle: '3D',
      soundSendBack: 'Marimba',
      soundTap: 'Classic',
      candidateLimit: '1 level',
      branchLimit: '1 branch',
      undoDepth: '1 move',
      quickPlayTimeLimitMs: '1.5 s',
    });
  });

  it('disables a stepper at the end of its range or choice list', () => {
    const rows = selectOptionsViewModel({
      ...DEFAULT_APP_OPTIONS,
      candidateLimit: 1,
      dragGhostScale: 1.3,
      undoMode: 'charge',
      soundWin: 'marimba',
    }).sections.flatMap((section) => section.rows);
    const limits = Object.fromEntries(
      rows.map((row) => [row.key, [row.canDecrement, row.canIncrement]]),
    );

    expect(limits).toMatchObject({
      candidateLimit: [false, true],
      dragGhostScale: [true, false],
      undoMode: [false, true],
      associationCost: [false, true],
      boardStyle: [false, true],
      branchLimit: [true, true],
      soundTap: [false, true],
      soundWin: [true, false],
    });
  });
});

const ENGLISH = withLanguage(DEFAULT_PLAYER_SETTINGS, 'en');

describe('selectLanguageRow', () => {
  it('shows Deutsch first and English last, each language in its own language', () => {
    expect(selectLanguageRow(DEFAULT_PLAYER_SETTINGS, en)).toEqual({
      label: 'Language',
      valueText: 'Deutsch',
      canDecrement: false,
      canIncrement: true,
    });
    expect(selectLanguageRow(ENGLISH, de)).toEqual({
      label: 'Sprache',
      valueText: 'English',
      canDecrement: true,
      canIncrement: false,
    });
  });
});

describe('selectWordBankRow', () => {
  it('lists only the banks of the language, so with one bank neither stepper works', () => {
    expect(selectWordBankRow(DEFAULT_PLAYER_SETTINGS, de)).toEqual({
      label: 'Wortbank',
      valueText: 'Deutsch',
      canDecrement: false,
      canIncrement: false,
    });
    expect(selectWordBankRow(ENGLISH, en)).toEqual({
      label: 'Word bank',
      valueText: 'English',
      canDecrement: false,
      canIncrement: false,
    });
  });

  it('names the bank in the language of the strings', () => {
    expect(selectWordBankRow(DEFAULT_PLAYER_SETTINGS, en).valueText).toBe('German');
    expect(selectWordBankRow(ENGLISH, de).valueText).toBe('Englisch');
  });
});
