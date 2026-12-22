import { act, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { DEFAULT_APP_OPTIONS } from '@/application/options/app-options';
import type { GameSaveV2 } from '@/application/ports/game-repository';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { GameScreen, type GameScreenProps } from '@/presentation/screens/game-screen';
import { soundPlayer } from '@/presentation/sound/sound-player';
import {
  categoryCardId,
  createBloomFixture,
  createLevelFromSpec,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import { savedGame, solveFixtureLevel } from '@tests/support/fixtures/generation';
import { skipDeal } from '@tests/support/ui/skip-deal';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.mock('@/presentation/sound/sound-player', () => ({
  soundPlayer: { play: jest.fn(), preload: jest.fn() },
  configureAudio: jest.fn(),
}));

jest.setTimeout(20000);

const play = soundPlayer.play as jest.Mock;
const cuesOf = (name: string) => play.mock.calls.filter(([cue]) => cue === name);

const TULIP = wordCardId('flowers', 'Tulip');
const ROSE = wordCardId('flowers', 'Rose');
const DOG = wordCardId('pets', 'Dog');
const CAT = wordCardId('pets', 'Cat');

const SPEC: LevelSpec = {
  id: 'level-deal',
  name: 'Deal Level',
  moves: 10,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [[TULIP, categoryCardId('flowers')], [DOG]],
  drawPile: [categoryCardId('pets'), CAT, ROSE],
};

async function renderScreen(
  props: GameScreenProps,
  services: ReturnType<typeof makeServices>,
  appear: string = 'game-menu-button',
) {
  const user = userEvent.setup();
  const Wrapper = makeWrapper(services);
  const screenWith = (more: Partial<GameScreenProps>) => (
    <TestSafeArea>
      <Wrapper>
        <GameScreen {...props} {...more} />
      </Wrapper>
    </TestSafeArea>
  );
  const view = await render(screenWith({}));
  await screen.findByTestId(appear);
  return {
    user,
    rerender: (more: Partial<GameScreenProps>) => view.rerender(screenWith(more)),
  };
}

/** A game that exists already, as Continue opens it. */
async function renderGame(
  props: Partial<GameScreenProps> = {},
  level: LevelDefinition = createLevelFromSpec(SPEC),
  saved: GameSaveV2 | null = null,
) {
  const services = makeServices([level], saved);
  return {
    services,
    ...(await renderScreen({ levelId: level.id, ...props }, services)),
  };
}

/** A new Easy game, which is searched for and then dealt. */
async function renderNewGame(props: Partial<GameScreenProps> = {}) {
  const services = makeServices([]);
  return {
    services,
    ...(await renderScreen(
      { levelId: null, request: { mode: 'easy' }, ...props },
      services,
      'game-back-button',
    )),
  };
}

beforeEach(() => {
  play.mockClear();
});

describe('GameScreen deal', () => {
  it('deals a new game, then the board is playable', async () => {
    const { user } = await renderNewGame();

    await skipDeal(user);
    await user.press(screen.getByTestId('draw-pile-button'));

    expect(await screen.findAllByTestId(/^waste-card-/)).not.toHaveLength(0);
    expect(cuesOf('deal')).toHaveLength(1);
  });

  it('shows the board at once without a deal, for Continue', async () => {
    await renderGame();

    expect(screen.queryByTestId('deal-layer')).toBeNull();
    expect(screen.queryByTestId('table-shield')).toBeNull();
    expect(cuesOf('deal')).toHaveLength(0);
  });

  it('only ends the deal on a tap: nothing is played or selected', async () => {
    const { user, services } = await renderNewGame();
    await screen.findByTestId('deal-layer');
    const before = await services.loadActiveSave();

    await skipDeal(user);

    expect(await services.loadActiveSave()).toEqual(before);
    for (const card of screen.getAllByTestId(/^tableau-card-/)) {
      expect(card).not.toBeSelected();
    }
  });

  it('waits for the screen to have entered', async () => {
    const { rerender } = await renderNewGame({ entered: false });
    await waitFor(() => expect(screen.getByTestId('shuffle-layer')).toBeTruthy());
    await act(async () => new Promise((resolve) => setTimeout(resolve, 500)));
    expect(screen.queryByTestId('deal-layer')).toBeNull();
    expect(cuesOf('deal')).toHaveLength(0);

    await rerender({ entered: true });

    expect(await screen.findByTestId('deal-layer')).toBeTruthy();
    expect(cuesOf('deal')).toHaveLength(1);
  });

  it('fades, restarts once and deals again from the menu', async () => {
    const { user } = await renderGame();
    await user.press(screen.getByTestId('draw-pile-button'));
    await screen.findByTestId(`waste-card-${ROSE}`);
    await user.press(screen.getByTestId('game-menu-button'));
    await user.press(screen.getByTestId('menu-restart-button'));

    await user.press(screen.getByTestId('confirm-modal-confirm'));
    expect(screen.getByTestId('table-shield')).toBeTruthy();
    await skipDeal(user);

    expect(screen.queryByTestId(`waste-card-${ROSE}`)).toBeNull();
    expect(cuesOf('restart')).toHaveLength(1);
    expect(cuesOf('deal')).toHaveLength(0);
  });

  it('hides the win overlay from Play again on, and deals', async () => {
    const { level } = createBloomFixture();
    const completed = solveFixtureLevel(level).finalState;
    const { user } = await renderGame({}, level, savedGame(level, completed));
    await waitFor(() => expect(screen.getByTestId('level-completed-overlay')).toBeVisible());

    await user.press(screen.getByTestId('completion-replay-button'));

    expect(screen.queryByTestId('level-completed-overlay')).toBeNull();
    await skipDeal(user);
    expect(screen.queryByTestId('level-completed-overlay')).toBeNull();
  });

  it('drops the celebration of the last category from Play again on', async () => {
    const level = createLevelFromSpec({
      ...SPEC,
      foundationSlots: 1,
      categories: [{ id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] }],
      tableau: [[categoryCardId('flowers')], [TULIP]],
      drawPile: [ROSE],
    });
    const { user } = await renderGame({}, level);
    await user.press(screen.getByTestId(`tableau-card-${categoryCardId('flowers')}`));
    await user.press(screen.getByTestId('foundation-slot-0'));
    await user.press(await screen.findByTestId(`tableau-card-${TULIP}`));
    await user.press(screen.getByTestId('foundation-slot-0'));
    await user.press(screen.getByTestId('draw-pile-button'));
    await user.press(await screen.findByTestId(`waste-card-${ROSE}`));
    await user.press(screen.getByTestId('foundation-slot-0'));
    await waitFor(() => expect(screen.getByTestId('level-completed-overlay')).toBeVisible());
    expect(screen.getByTestId('category-celebration')).toBeTruthy();

    await user.press(screen.getByTestId('completion-replay-button'));

    expect(screen.getByTestId('table-shield')).toBeTruthy();
    expect(screen.queryByTestId('category-celebration')).toBeNull();
  });

  it('finishes the deal and opens the menu', async () => {
    const { user } = await renderNewGame();
    await screen.findByTestId('deal-layer');

    await user.press(screen.getByTestId('game-menu-button'));

    expect(screen.getByTestId('menu-modal')).toBeVisible();
    expect(screen.queryByTestId('deal-layer')).toBeNull();
  });

  it('leaves on Back during the deal', async () => {
    const onExit = jest.fn();
    const { user } = await renderNewGame({ onExit });
    await screen.findByTestId('deal-layer');

    await user.press(screen.getByTestId('game-back-button'));

    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('shows no layer or shield on the 3D board', async () => {
    const services = makeServices([]);
    await services.options.set({ ...DEFAULT_APP_OPTIONS, boardStyle: '3d' });
    await renderScreen({ levelId: null, request: { mode: 'easy' } }, services, 'game-menu-button');
    await act(async () => undefined);

    expect(screen.queryByTestId('deal-layer')).toBeNull();
    expect(screen.queryByTestId('table-shield')).toBeNull();
    expect(cuesOf('deal')).toHaveLength(1);
  });
});
