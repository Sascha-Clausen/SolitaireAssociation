import { render, screen, userEvent, within } from '@testing-library/react-native';
import { DEFAULT_APP_OPTIONS } from '@/application/options/app-options';
import { GameScreen } from '@/presentation/screens/game-screen';
import {
  categoryCardId,
  createLevelFromSpec,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

// docs/game-rules.md §9: the Wrong association option in a running game.

const FLOWERS = categoryCardId('flowers');
const TULIP = wordCardId('flowers', 'Tulip');
const DOG = wordCardId('pets', 'Dog');

const SPEC: LevelSpec = {
  id: 'level-association-cost',
  name: 'Association Cost',
  moves: 10,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip'] },
    { id: 'pets', name: 'Pets', words: ['Dog'] },
  ],
  tableau: [[TULIP, FLOWERS], [DOG]],
  drawPile: [categoryCardId('pets')],
};

async function renderFreeGame() {
  const user = userEvent.setup();
  const level = createLevelFromSpec(SPEC);
  const services = makeServices([level]);
  await services.options.set({ ...DEFAULT_APP_OPTIONS, associationCost: 'free' });
  const Wrapper = makeWrapper(services);
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={level.id} />
      </Wrapper>
    </TestSafeArea>,
  );
  await screen.findByText('Association Cost');
  return user;
}

describe('GameScreen with free wrong associations', () => {
  it('shows the feedback and keeps the move counter', async () => {
    const user = await renderFreeGame();
    await user.press(screen.getByTestId(`tableau-card-${FLOWERS}`));
    await user.press(screen.getByTestId('foundation-slot-0'));
    expect(await screen.findByText('9')).toBeTruthy();

    await user.press(screen.getByTestId(`tableau-card-${DOG}`));
    await user.press(screen.getByTestId('foundation-slot-0'));

    expect(await screen.findByText('Dog does not belong to Flowers.')).toBeTruthy();
    expect(screen.getByText('9')).toBeTruthy();
  });

  it('says so in the rules', async () => {
    const user = await renderFreeGame();

    await user.press(screen.getByTestId('game-menu-button'));
    await user.press(screen.getByTestId('menu-rules-button'));

    expect(
      within(screen.getByTestId('rules-modal')).getByText(/incorrect association[^.]*free/i),
    ).toBeTruthy();
  });
});
