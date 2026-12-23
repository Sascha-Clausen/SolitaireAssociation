import { render, screen } from '@testing-library/react-native';
import { DEFAULT_APP_OPTIONS } from '@/presentation/options/app-options';
import { GameScreen } from '@/presentation/screens/game-screen';
import {
  categoryCardId,
  createLevelFromSpec,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

// docs/game-rules.md §12.4: the Break words below option in a running game.

const SPEC: LevelSpec = {
  name: 'Card Split',
  moves: 10,
  foundationSlots: 2,
  categories: [
    { id: 'sports', name: 'Sports', words: ['Volleyball'] },
    { id: 'pets', name: 'Pets', words: ['Dog'] },
  ],
  tableau: [[wordCardId('sports', 'Volleyball')], [wordCardId('pets', 'Dog')]],
  drawPile: [categoryCardId('sports'), categoryCardId('pets')],
};

async function renderGameWith(cardSplitScale: number) {
  const level = createLevelFromSpec(SPEC);
  const services = makeServices([level]);
  await services.options.set({ ...DEFAULT_APP_OPTIONS, cardSplitScale });
  const Wrapper = makeWrapper(services);
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={level.id} />
      </Wrapper>
    </TestSafeArea>,
  );
  await screen.findByText('Custom');
}

describe('GameScreen with the Break words below option', () => {
  it('keeps a long word whole while it stays above the limit', async () => {
    await renderGameWith(0.7);

    expect(screen.getByText('Volleyball')).toBeTruthy();
  });

  it('splits the same word when the limit is raised', async () => {
    await renderGameWith(1);

    expect(screen.getByText('Volley-\nball')).toBeTruthy();
    expect(screen.queryByText('Volleyball')).toBeNull();
  });
});
