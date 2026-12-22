import { en as strings } from '@/presentation/i18n/strings-en';

describe('English strings', () => {
  it('formats picker text', () => {
    expect(strings.picker.continue('Hard')).toBe('Continue (Hard)');
    expect(strings.picker.customName).toBe('Custom game');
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
    expect(strings.feedback.lockNeedsKeys(1)).toBe('Needs 1 more key.');
    expect(strings.feedback.lockNeedsKeys(3)).toBe('Needs 3 more keys.');
    expect(strings.overlays.completedBody('First Bloom')).toBe('You finished First Bloom.');
  });

  it('formats each Custom setting value with its unit', () => {
    const { value } = strings.custom;
    expect(value.slots(1)).toBe('1 slot');
    expect(value.slots(3)).toBe('3 slots');
    expect(value.columns(5)).toBe('5 columns');
    expect(value.cards(0)).toBe('0 cards');
    expect(value.cards(1)).toBe('1 card');
    expect(value.recycles(1)).toBe('1 recycle');
    expect(value.recycles(4)).toBe('4 recycles');
    expect(value.percent(55)).toBe('55%');
    expect(value.points(15)).toBe('±15 points');
    expect(value.moves(0)).toBe('0 moves');
    expect(value.moves(1)).toBe('1 move');
    expect(value.locks(1)).toBe('1 lock');
    expect(value.keys(3)).toBe('3 keys');
  });

  it('names each Custom check the way a player reads it', () => {
    expect(strings.custom.checks).toEqual({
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

  it('words a Custom timeout with and without the most common problem', () => {
    expect(strings.custom.timedOut(1, 'Category mixing')).toBe(
      'No level was found with these settings within 1 second. Most common problem: Category mixing.',
    );
    expect(strings.custom.timedOutNoCheck(1)).toBe(
      'No level was found with these settings within 1 second.',
    );
  });

  it('keeps the rules reference complete', () => {
    expect(strings.rules.sections.length).toBeGreaterThanOrEqual(4);
    expect(strings.rules.sections.map((section) => section.heading)).toEqual(
      expect.arrayContaining(['The goal', 'Moving cards', 'Drawing', 'The foundation', 'Moves']),
    );
  });

  it('explains locks and keys in the rules reference', () => {
    expect(strings.rules.sections.map((section) => section.heading)).toContain('Locks and keys');
  });

  it('says a key is uncovered in a column, never drawn', () => {
    const body = strings.rules.sections.find(
      (section) => section.heading === 'Locks and keys',
    )?.body;

    expect(body).toContain('uncover it in a column');
    expect(body).not.toMatch(/draw/i);
  });

  it('explains that a category card caps its words and takes them to a slot', () => {
    const section = (heading: string) =>
      strings.rules.sections.find((candidate) => candidate.heading === heading)?.body;

    expect(section('Moving cards')).toMatch(/category card[^.]*on top of its own words/i);
    expect(section('Moving cards')).toMatch(/nothing more can be added/i);
    expect(section('The foundation')).toMatch(/words join a category only in a foundation slot/i);
    expect(section('The foundation')).toMatch(/category card on top of its own words/i);
  });
});
