import {
  TABLE_AT_REST,
  tableMotionReducer,
  type TableMotionEvent,
  type TableMotionState,
  type TablePhase,
} from '@/presentation/models/table-motion';

const at = (phase: TablePhase, holding = false): TableMotionState => ({
  phase,
  kind: 'restart',
  holding,
  fromCentre: false,
});

describe('tableMotionReducer', () => {
  it.each<[string, TableMotionState, TableMotionEvent, TableMotionState]>([
    [
      'fades from rest and holds',
      TABLE_AT_REST,
      { type: 'FADE', kind: 'restart', animated: true },
      at('fading', true),
    ],
    [
      'covers at once without animation',
      TABLE_AT_REST,
      { type: 'FADE', kind: 'restart', animated: false },
      at('covered', true),
    ],
    ['covers once faded', at('fading', true), { type: 'FADED' }, at('covered', true)],
    ['releases the hold', at('covered', true), { type: 'RELEASE' }, at('covered')],
    ['releases while fading', at('fading', true), { type: 'RELEASE' }, at('fading')],
    ['deals when ready', at('covered'), { type: 'READY', animated: true }, at('dealing')],
    ['rests without animation', at('covered'), { type: 'READY', animated: false }, at('rest')],
    ['shuffles a covered table', at('covered', true), { type: 'SHUFFLE' }, at('shuffling', true)],
    [
      'deals from the centre after a shuffle',
      at('shuffling'),
      { type: 'READY', animated: true },
      { ...at('dealing'), fromCentre: true },
    ],
    ['resets a shuffle', at('shuffling', true), { type: 'RESET' }, at('rest')],
    ['ends the deal', at('dealing'), { type: 'DEALT' }, at('rest')],
    ['resets', at('fading', true), { type: 'RESET' }, at('rest')],
  ])('%s', (_name, state, event, expected) => {
    expect(tableMotionReducer(state, event)).toEqual(expected);
  });

  it.each<[string, TableMotionState, TableMotionEvent]>([
    ['FADE while dealing', at('dealing'), { type: 'FADE', kind: 'new', animated: true }],
    ['FADED at rest', at('rest'), { type: 'FADED' }],
    ['RELEASE without a hold', at('covered'), { type: 'RELEASE' }],
    ['READY while holding', at('covered', true), { type: 'READY', animated: true }],
    ['READY at rest', at('rest'), { type: 'READY', animated: true }],
    ['SHUFFLE at rest', at('rest'), { type: 'SHUFFLE' }],
    ['READY while shuffling and holding', at('shuffling', true), { type: 'READY', animated: true }],
    ['DEALT while covered', at('covered'), { type: 'DEALT' }],
    ['RESET at rest', TABLE_AT_REST, { type: 'RESET' }],
  ])('returns the same state for %s', (_name, state, event) => {
    expect(tableMotionReducer(state, event)).toBe(state);
  });
});
