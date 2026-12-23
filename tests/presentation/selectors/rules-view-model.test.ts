import { selectRulesSections } from '@/presentation/selectors/rules-view-model';
import { de } from '@/presentation/i18n/strings-de';
import { en as strings } from '@/presentation/i18n/strings-en';

// docs/game-rules.md §9: the How to play "Moves" text follows the Wrong association option.

const movesBody = (cost: 'charge' | 'free') =>
  selectRulesSections(cost, strings).find((section) => section.heading === 'Moves')?.body;

describe('selectRulesSections', () => {
  it('keeps every section in order and says a wrong association costs a move by default', () => {
    expect(selectRulesSections('charge', strings).map((section) => section.heading)).toEqual(
      strings.rules.sections.map((section) => section.heading),
    );
    expect(movesBody('charge')).toMatch(/wrong category costs a move/i);
  });

  it('says a wrong association is free when the option is free', () => {
    expect(movesBody('free')).toMatch(/wrong category is free/i);
    expect(movesBody('free')).not.toMatch(/costs a move/i);
  });

  it('follows the Wrong association option in German too', () => {
    const body = (cost: 'charge' | 'free') =>
      selectRulesSections(cost, de).find((section) => section.heading === de.rules.movesHeading)
        ?.body;

    expect(body('charge')).toMatch(/falschen Kategorie kostet einen Zug/);
    expect(body('free')).toBe(de.rules.movesFreeAssociation);
  });
});
