import { DEFAULT_APP_OPTIONS } from '@/application/options/app-options';
import { selectOptionsViewModel } from '@/presentation/selectors/options-view-model';

describe('selectOptionsViewModel', () => {
  it('groups the options in four sections, in screen order', () => {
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
          'wordBank',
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
      ['Word bank', 'English'],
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
    ]);
  });

  it('names the other choices and singular counts', () => {
    const rows = selectOptionsViewModel({
      ...DEFAULT_APP_OPTIONS,
      unsolvedRank: 'first',
      wordBank: 'german',
      associationCost: 'free',
      undoMode: 'refund',
      joinAnimation: 'glow',
      completeAnimation: 'glow',
      candidateLimit: 1,
      branchLimit: 1,
      undoDepth: 1,
      quickPlayTimeLimitMs: 1500,
    }).sections.flatMap((section) => section.rows);
    const text = Object.fromEntries(rows.map((row) => [row.key, row.valueText]));

    expect(text).toMatchObject({
      unsolvedRank: 'First',
      wordBank: 'German',
      associationCost: 'Free',
      undoMode: 'Refund (move comes back)',
      joinAnimation: 'Gold glow',
      completeAnimation: 'Gold glow',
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
    }).sections.flatMap((section) => section.rows);
    const limits = Object.fromEntries(
      rows.map((row) => [row.key, [row.canDecrement, row.canIncrement]]),
    );

    expect(limits).toMatchObject({
      candidateLimit: [false, true],
      dragGhostScale: [true, false],
      undoMode: [false, true],
      associationCost: [false, true],
      branchLimit: [true, true],
    });
  });
});
