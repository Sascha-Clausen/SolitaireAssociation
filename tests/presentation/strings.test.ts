import { strings } from '@/presentation/strings';

describe('strings', () => {
  it('formats level-select text', () => {
    expect(strings.levelSelect.completedCount(1, 3)).toBe('1 of 3 complete');
    expect(strings.levelSelect.continueHint('First Bloom')).toBe('Resume First Bloom');
    expect(strings.levelSelect.categories(1)).toBe('1 category');
    expect(strings.levelSelect.categories(3)).toBe('3 categories');
    expect(strings.picker.columns(4)).toBe('4 columns');
    expect(strings.levelSelect.moves(80)).toBe('80 moves');
  });

  it('formats game text', () => {
    expect(strings.game.level('First Bloom')).toBe('First Bloom');
    expect(strings.game.categories(1, 3)).toBe('1 / 3 categories');
    expect(strings.game.moves(1)).toBe('1 move');
    expect(strings.game.moves(5)).toBe('5 moves');
    expect(strings.game.cardsLeft(6)).toBe('6 left');
  });

  it('formats feedback and overlay text', () => {
    expect(strings.feedback.incorrectAssociation('Rose', 'Pets')).toBe(
      'Rose does not belong to Pets.',
    );
    expect(strings.feedback.movesGranted(5)).toBe('+5 moves added.');
    expect(strings.overlays.completedBody('First Bloom')).toBe('You finished First Bloom.');
  });

  it('formats the category-complete announcement', () => {
    expect(strings.feedback.categoryCompletedAnnouncement('Flowers')).toBe(
      'Category complete: Flowers',
    );
  });

  it('keeps the rules reference complete', () => {
    expect(strings.rules.sections.length).toBeGreaterThanOrEqual(4);
    expect(strings.rules.sections.map((section) => section.heading)).toEqual(
      expect.arrayContaining(['The goal', 'Moving cards', 'Drawing', 'The foundation', 'Moves']),
    );
  });

  it('explains that a category card caps its words and takes them to a slot', () => {
    const section = (heading: string) =>
      strings.rules.sections.find((candidate) => candidate.heading === heading)?.body;

    expect(section('Moving cards')).toMatch(/category card[^.]*on top of its own words/i);
    expect(section('Moving cards')).toMatch(/nothing more can be added/i);
    expect(section('The foundation')).toMatch(/words join a category only in a foundation slot/i);
    expect(section('The foundation')).toMatch(/category card on top of its own words/i);
  });

  it('formats each Custom setting value with its unit', () => {
    expect(strings.custom.value.slots(1)).toBe('1 slot');
    expect(strings.custom.value.slots(3)).toBe('3 slots');
    expect(strings.custom.value.columns(5)).toBe('5 columns');
    expect(strings.custom.value.cards(0)).toBe('0 cards');
    expect(strings.custom.value.cards(1)).toBe('1 card');
    expect(strings.custom.value.recycles(1)).toBe('1 recycle');
    expect(strings.custom.value.recycles(4)).toBe('4 recycles');
    expect(strings.custom.value.percent(55)).toBe('55%');
    expect(strings.custom.value.points(15)).toBe('±15 points');
    expect(strings.custom.value.moves(0)).toBe('0 moves');
    expect(strings.custom.value.moves(1)).toBe('1 move');
  });

  it('names each Custom check the way a tester reads it', () => {
    expect(strings.custom.checks).toEqual({
      categories: 'Enough categories',
      columns: 'Column count',
      layout: 'Face-down layout',
      drawPile: 'Draw pile size',
      recycles: 'Recycle count',
      mixing: 'Category mixing',
      extraMoves: 'Extra moves',
      solutionLength: 'Solution length',
    });
  });

  it('words the timeout with the most-missed check and its count', () => {
    expect(strings.custom.timedOut(1, 'Category mixing', 180, 200)).toBe(
      'No level could be generated with these settings within 1 second. Category mixing missed 180 of 200 attempts.',
    );
    expect(strings.custom.timedOut(1, 'Draw pile size', 1, 1)).toBe(
      'No level could be generated with these settings within 1 second. Draw pile size missed 1 of 1 attempt.',
    );
  });

  it('words the timeout without a check when none was missed', () => {
    expect(strings.custom.timedOutNoCheck(1)).toBe(
      'No level could be generated with these settings within 1 second.',
    );
  });
});
