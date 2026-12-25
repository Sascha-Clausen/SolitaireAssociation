import { practiceLevel } from '@/application/practice/practice-level';
import { LANGUAGES } from '@/domain/generation/word-bank';
import { validateLevelDefinition } from '@/domain/services/level-validator';

describe('practiceLevel', () => {
  it.each(LANGUAGES)('is a valid level in %s', (language) => {
    expect(validateLevelDefinition(practiceLevel(language)).ok).toBe(true);
  });

  it('deals the same table in every language', () => {
    const shapeOf = (language: (typeof LANGUAGES)[number]) => {
      const level = practiceLevel(language);
      return {
        id: level.id,
        moves: level.moves,
        foundationSlots: level.foundationSlots,
        tableau: level.tableau,
        drawPile: level.drawPile,
        cards: level.cards.map(({ id, type, faceUp }) => ({ id, type, faceUp })),
      };
    };
    const [first, ...others] = LANGUAGES.map(shapeOf);

    others.forEach((shape) => expect(shape).toEqual(first));
  });

  it('is named in its language and is not a generated level', () => {
    expect(practiceLevel('en')).toMatchObject({ id: 'practice', name: 'Practice table' });
    expect(practiceLevel('de').name).toBe('Übungstisch');
  });

  it('lays out the table so the first flicks have columns and slots to aim at', () => {
    const level = practiceLevel('en');

    expect(level).toMatchObject({ moves: 99, foundationSlots: 4 });
    expect(level.categories).toHaveLength(4);
    expect(level.tableau.map((column) => column.length)).toEqual([2, 1, 1, 1, 1]);
    expect(level.drawPile).toHaveLength(level.cards.length - 6);
  });
});
