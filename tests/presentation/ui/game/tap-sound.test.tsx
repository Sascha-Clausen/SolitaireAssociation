import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import HomeRoute from '@/app/index';
import OptionsRoute from '@/app/options';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { GameScreen } from '@/presentation/screens/game-screen';
import {
  cardId,
  categoryCardId,
  createFixture,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

jest.mock('@/presentation/sound/sound-player', () => ({
  soundPlayer: { play: jest.fn(), preload: jest.fn() },
  configureAudio: jest.fn(),
}));

jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    useIsFocused: () => true,
    router: {
      push: jest.fn(),
      replace: jest.fn(),
      back: jest.fn(),
      canGoBack: () => true,
    },
    useFocusEffect: (effect: () => void) => {
      useEffect(effect, [effect]);
    },
    Redirect: () => null,
  };
});

const play = soundPlayer.play as jest.Mock;

beforeEach(() => {
  play.mockClear();
});

/** Only the tap cue: the board and picker cues are not what these tests are about. */
function tapCalls() {
  return play.mock.calls.filter(([cue]) => cue === 'tap');
}

const FLOWERS = categoryCardId('flowers');
const TULIP = wordCardId('flowers', 'Tulip');

/** One draw is possible, so Undo becomes available after the first draw. */
const ONE_DRAW_SPEC: LevelSpec = {
  categories: [{ id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] }],
  tableau: [[FLOWERS], [TULIP]],
  drawPile: [wordCardId('flowers', 'Rose')],
};

async function renderGameScreen() {
  const level = createFixture(ONE_DRAW_SPEC).level;
  const services = makeServices([level]);
  const Wrapper = makeWrapper(services);
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={level.id} />
      </Wrapper>
    </TestSafeArea>,
  );
  await screen.findByTestId('draw-pile-button');
}

describe('Tap sound on shared buttons', () => {
  it('plays tap for the game header menu button', async () => {
    const user = userEvent.setup();
    await renderGameScreen();

    await user.press(screen.getByTestId('game-menu-button'));

    expect(screen.getByTestId('menu-modal')).toBeTruthy();
    expect(tapCalls()).toHaveLength(1);
  });

  it('plays tap for a DialogButton in the menu modal', async () => {
    const user = userEvent.setup();
    await renderGameScreen();
    await user.press(screen.getByTestId('game-menu-button'));
    play.mockClear();

    await user.press(screen.getByTestId('menu-rules-button'));

    expect(screen.getByTestId('rules-modal')).toBeTruthy();
    expect(tapCalls()).toHaveLength(1);
  });

  it('plays tap for the Undo button in the action bar once it is enabled', async () => {
    const user = userEvent.setup();
    await renderGameScreen();
    await user.press(screen.getByTestId('draw-pile-button'));
    await waitFor(() => expect(screen.getByTestId('undo-button')).toBeEnabled());
    play.mockClear();

    await user.press(screen.getByTestId('undo-button'));

    expect(tapCalls()).toHaveLength(1);
  });

  it('plays no tap for a tableau card or the draw pile, which play their board sounds', async () => {
    const user = userEvent.setup();
    await renderGameScreen();

    await user.press(screen.getByTestId(`tableau-card-${cardId(TULIP)}`));
    await user.press(screen.getByTestId('draw-pile-button'));

    expect(tapCalls()).toHaveLength(0);
  });

  it('plays tap for a difficulty button on the start screen', async () => {
    const services = makeServices([], null);
    const Wrapper = makeWrapper(services);
    const user = userEvent.setup();
    await render(
      <TestSafeArea>
        <Wrapper>
          <HomeRoute />
        </Wrapper>
      </TestSafeArea>,
    );
    await waitFor(() => expect(screen.getByTestId('difficulty-easy')).toBeEnabled());
    play.mockClear();

    await user.press(screen.getByTestId('difficulty-easy'));

    await waitFor(() => expect(tapCalls()).toHaveLength(1));
  });

  it('plays tap for a stepper increment on the Options screen', async () => {
    const services = makeServices([]);
    const Wrapper = makeWrapper(services);
    const user = userEvent.setup();
    await render(
      <TestSafeArea>
        <Wrapper>
          <OptionsRoute />
        </Wrapper>
      </TestSafeArea>,
    );
    expect(screen.getByTestId('option-undoMode-increment')).toBeEnabled();
    play.mockClear();

    await user.press(screen.getByTestId('option-undoMode-increment'));

    expect(tapCalls()).toHaveLength(1);
  });
});
