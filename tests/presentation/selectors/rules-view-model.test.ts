import { selectRulesSections } from '@/presentation/selectors/rules-view-model';
import { strings } from '@/presentation/strings';

// docs/game-rules.md §9: the How to play "Moves" text follows the Wrong association option.

const movesBody = (cost: 'charge' | 'free') =>
  selectRulesSections(cost).find((section) => section.heading === 'Moves')?.body;

describe('selectRulesSections', () => {
  it('keeps every section in order and says a wrong association costs a move by default', () => {
    expect(selectRulesSections('charge').map((section) => section.heading)).toEqual(
      strings.rules.sections.map((section) => section.heading),
    );
    expect(movesBody('charge')).toMatch(/incorrect association still costs a move/i);
  });

  it('says a wrong association is free when the option is free', () => {
    expect(movesBody('free')).toMatch(/incorrect association[^.]*free/i);
    expect(movesBody('free')).not.toMatch(/costs a move/i);
  });
});
