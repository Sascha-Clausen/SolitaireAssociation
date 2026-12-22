import { en as strings } from '@/presentation/i18n/strings-en';

describe('English strings', () => {
  it('formats picker text', () => {
    expect(strings.picker.continue('Hard')).toBe('Continue (Hard)');
    expect(strings.picker.customName).toBe('Custom game');
  });

  it('formats game text', () => {
    expect(strings.game.level('First Bloom')).toBe('First Bloom');
    expect(strings.game.categories(1, 3)).toBe('1 / 3 categories');
    expect(strings.game.cardsLeft(6)).toBe('6 left');
  });

  it('formats feedback and overlay text', () => {
    expect(strings.feedback.incorrectAssociation('Rose', 'Pets')).toBe(
      'Rose does not belong to Pets.',
    );
    expect(strings.feedback.movesGranted(5)).toBe('+5 moves added.');
    expect(strings.feedback.lockNeedsKeys(1)).toBe('Needs 1 more key.');
    expect(strings.feedback.lockNeedsKeys(3)).toBe('Needs 3 more keys.');
    expect(strings.overlays.completedBody(strings.difficulty.easy)).toBe(
      'You solved this Easy level.',
    );
    expect(strings.overlays.completedBody(strings.difficulty.custom)).toBe(
      'You solved this Custom level.',
    );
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
    expect(value.plusMinusPercent(15)).toBe('±15%');
    expect(value.moves(0)).toBe('0 moves');
    expect(value.moves(1)).toBe('1 move');
    expect(value.locks(1)).toBe('1 lock');
    expect(value.keys(3)).toBe('3 keys');
  });

  it('names the last sound error, or none', () => {
    const { lastSoundError } = strings.advancedSettings;
    expect(lastSoundError(null)).toBe('Last sound error: none');
    expect(lastSoundError('tap: no file')).toBe('Last sound error: tap: no file');
  });

  it('formats each advanced setting value with its unit, singular and plural', () => {
    const { value } = strings.advancedSettings;
    expect(value.seconds(5000)).toBe('5 s');
    expect(value.secondsTenths(3000)).toBe('3.0 s');
    expect(value.seeds(1)).toBe('1 seed');
    expect(value.seeds(50)).toBe('50 seeds');
    expect(value.levels(1)).toBe('1 level');
    expect(value.levels(10)).toBe('10 levels');
    expect(value.branches(1)).toBe('1 branch');
    expect(value.branches(10)).toBe('10 branches');
    expect(value.moves(1)).toBe('1 move');
    expect(value.moves(50)).toBe('50 moves');
    expect(value.points(7)).toBe('7 pt');
    expect(value.milliseconds(180)).toBe('180 ms');
    expect(value.scale(1.05)).toBe('105%');
    expect(value.pointsPerSecond(900)).toBe('900 pt/s');
    expect(value.degrees(30)).toBe('30°');
    expect(value.cardWidths(1)).toBe('1.0 card widths');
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
      expect.arrayContaining([
        'The goal',
        'Moving cards',
        'Drawing',
        'The slots',
        'Moves',
        'When you are stuck',
      ]),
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
    expect(section('The slots')).toMatch(/only there do they count/i);
    expect(section('The slots')).toMatch(/category card on top of its own words/i);
  });

  it('names only what the board shows', () => {
    expect(JSON.stringify(strings.rules)).not.toMatch(/tableau|foundation|waste/i);
  });
});
