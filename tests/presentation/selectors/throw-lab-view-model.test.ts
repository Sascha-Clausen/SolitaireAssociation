import { STRINGS } from '@/presentation/i18n/strings-context';
import { DEFAULT_APP_OPTIONS } from '@/presentation/options/app-options';
import {
  selectThrowLabViewModel,
  THROW_LAB_KEYS,
  throwLabSnippet,
} from '@/presentation/selectors/throw-lab-view-model';

describe('selectThrowLabViewModel', () => {
  it('lists the six throw values with their labels, units and ranges', () => {
    const rows = selectThrowLabViewModel(DEFAULT_APP_OPTIONS, STRINGS.en);

    expect(rows.map((row) => row.key)).toEqual(THROW_LAB_KEYS);
    expect(rows.map((row) => [row.label, row.valueText])).toEqual([
      ['Throw speed', '900 pt/s'],
      ['Throw flight time', '260 ms'],
      ['Throw spin', '15°'],
      ['Drag tilt', '10°'],
      ['Dragged card scale', '105%'],
      ['Landing bounce', '8%'],
    ]);
    expect(rows[0]).toMatchObject({ value: 900, min: 200, max: 3000, step: 100 });
  });

  it('writes the values in German', () => {
    const rows = selectThrowLabViewModel(DEFAULT_APP_OPTIONS, STRINGS.de);

    expect(rows[2]).toMatchObject({ label: 'Drehung beim Wurf', valueText: '15°' });
  });
});

describe('throwLabSnippet', () => {
  it('writes one line per value, to paste over the defaults', () => {
    const snippet = throwLabSnippet({ ...DEFAULT_APP_OPTIONS, dragThrowSpeed: 1200 });

    expect(snippet).toBe(
      [
        'dragThrowSpeed: 1200,',
        'dragThrowFlightMs: 260,',
        'dragThrowSpin: 15,',
        'dragTiltDegrees: 10,',
        'dragGhostScale: 1.05,',
        'dragLandingBounce: 0.08,',
      ].join('\n'),
    );
  });
});
