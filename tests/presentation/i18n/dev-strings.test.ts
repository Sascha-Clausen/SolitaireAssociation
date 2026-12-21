import { devStrings } from '@/presentation/i18n/dev-strings';

describe('development strings', () => {
  it('formats each Custom setting value with its unit', () => {
    expect(devStrings.custom.value.slots(1)).toBe('1 slot');
    expect(devStrings.custom.value.slots(3)).toBe('3 slots');
    expect(devStrings.custom.value.columns(5)).toBe('5 columns');
    expect(devStrings.custom.value.cards(0)).toBe('0 cards');
    expect(devStrings.custom.value.cards(1)).toBe('1 card');
    expect(devStrings.custom.value.recycles(1)).toBe('1 recycle');
    expect(devStrings.custom.value.recycles(4)).toBe('4 recycles');
    expect(devStrings.custom.value.percent(55)).toBe('55%');
    expect(devStrings.custom.value.points(15)).toBe('±15 points');
    expect(devStrings.custom.value.moves(0)).toBe('0 moves');
    expect(devStrings.custom.value.moves(1)).toBe('1 move');
    expect(devStrings.custom.value.locks(1)).toBe('1 lock');
    expect(devStrings.custom.value.keys(3)).toBe('3 keys');
  });

  it('names each Custom check the way a tester reads it', () => {
    expect(devStrings.custom.checks).toEqual({
      categories: 'Enough categories',
      columns: 'Column count',
      layout: 'Face-down layout',
      drawPile: 'Draw pile size',
      recycles: 'Recycle count',
      mixing: 'Category mixing',
      extraMoves: 'Extra moves',
      solutionLength: 'Solution length',
      locks: 'Lock count',
    });
  });

  it('words the timeout with the most-missed check and its count', () => {
    expect(devStrings.custom.timedOut(1, 'Category mixing', 180, 200)).toBe(
      'No level could be generated with these settings within 1 second. Category mixing missed 180 of 200 attempts.',
    );
    expect(devStrings.custom.timedOut(1, 'Draw pile size', 1, 1)).toBe(
      'No level could be generated with these settings within 1 second. Draw pile size missed 1 of 1 attempt.',
    );
  });

  it('words the timeout without a check when none was missed', () => {
    expect(devStrings.custom.timedOutNoCheck(1)).toBe(
      'No level could be generated with these settings within 1 second.',
    );
  });
});
