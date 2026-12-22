import { render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import { DEFAULT_APP_OPTIONS, type BoardStyle } from '@/application/options/app-options';
import { GameScreen } from '@/presentation/screens/game-screen';
import { createEngineFixture } from '@tests/support/fixtures/engine';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

async function renderGame(boardStyle?: BoardStyle) {
  const { level } = createEngineFixture();
  const services = makeServices([level]);
  if (boardStyle) {
    await services.options.set({ ...DEFAULT_APP_OPTIONS, boardStyle });
  }
  const Wrapper = makeWrapper(services);
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={level.id} />
      </Wrapper>
    </TestSafeArea>,
  );
  await waitFor(() => expect(screen.queryByTestId('game-loading')).toBeNull());
  return services;
}

describe('Game screen board choice (the Board advanced setting, ADR-0034)', () => {
  it('shows the classic board by default', async () => {
    await renderGame();
    await waitFor(() => expect(screen.getByTestId('board-scroll')).toBeTruthy());
    expect(screen.queryByTestId('board3d')).toBeNull();
  });

  it('shows the 3D board when the option is 3D', async () => {
    await renderGame('3d');
    await waitFor(() => expect(screen.getByTestId('board3d')).toBeTruthy());
    expect(screen.queryByTestId('board-scroll')).toBeNull();
  });

  describe('the frame-rate counter', () => {
    const globals = globalThis as unknown as { __DEV__: boolean };

    afterEach(() => {
      globals.__DEV__ = true;
    });

    it.each([
      [true, 1],
      [false, 0],
    ])('with __DEV__ %s shows %i counter', async (dev, count) => {
      globals.__DEV__ = dev;
      await renderGame('3d');
      await waitFor(() => expect(screen.getByTestId('board3d')).toBeTruthy());

      expect(screen.queryAllByTestId('board3d-fps')).toHaveLength(count);
    });
  });

  it('switches a game in progress between the boards', async () => {
    const services = await renderGame();
    await waitFor(() => expect(screen.getByTestId('board-scroll')).toBeTruthy());

    await services.options.set({ ...DEFAULT_APP_OPTIONS, boardStyle: '3d' });
    await waitFor(() => expect(screen.getByTestId('board3d')).toBeTruthy());

    await services.options.set({ ...DEFAULT_APP_OPTIONS, boardStyle: 'classic' });
    await waitFor(() => expect(screen.getByTestId('board-scroll')).toBeTruthy());
  });

  it.each<BoardStyle>(['classic', '3d'])(
    'has no Settings button on the %s board (ADR-0029)',
    async (boardStyle) => {
      await renderGame(boardStyle);
      await waitFor(() => expect(screen.getByTestId('game-menu-button')).toBeTruthy());

      expect(screen.queryByTestId('game-settings-button')).toBeNull();
      expect(screen.queryByTestId('settings-modal')).toBeNull();
    },
  );
});

describe('A new level on the 3D board', () => {
  it('waits on the spinner with a Back button, then shows the board without layers', async () => {
    const services = makeServices([]);
    await services.options.set({ ...DEFAULT_APP_OPTIONS, boardStyle: '3d' });
    const onExit = jest.fn();
    const Wrapper = makeWrapper(services);
    await render(
      <TestSafeArea>
        <Wrapper>
          <GameScreen levelId={null} request={{ mode: 'easy' }} onExit={onExit} />
        </Wrapper>
      </TestSafeArea>,
    );

    const loading = screen.getByTestId('game-loading');
    expect(within(loading).getByText('Dealing a new level…')).toBeTruthy();
    expect(screen.getByTestId('game-loading-back')).toBeEnabled();
    expect(screen.queryByTestId('shuffle-layer')).toBeNull();

    expect(await screen.findByTestId('board3d')).toBeTruthy();
    expect(screen.queryByTestId('deal-layer')).toBeNull();
    expect(screen.queryByTestId('table-shield')).toBeNull();
  });

  it('cancels the search on Back', async () => {
    const services = makeServices([]);
    await services.options.set({ ...DEFAULT_APP_OPTIONS, boardStyle: '3d' });
    jest
      .spyOn(services, 'createGeneratedGame')
      .mockImplementation(() => new Promise(() => undefined));
    const onStartCancelled = jest.fn();
    const Wrapper = makeWrapper(services);
    const user = userEvent.setup();
    await render(
      <TestSafeArea>
        <Wrapper>
          <GameScreen
            levelId={null}
            request={{ mode: 'easy' }}
            onStartCancelled={onStartCancelled}
          />
        </Wrapper>
      </TestSafeArea>,
    );

    await user.press(screen.getByTestId('game-loading-back'));

    expect(onStartCancelled).toHaveBeenCalledTimes(1);
  });
});
