import { en as strings } from '@/presentation/i18n/strings-en';

describe('English strings', () => {
  it('formats picker text', () => {
    expect(strings.picker.columns(4)).toBe('4 columns');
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
