import {
  act,
  render,
  renderHook,
  screen,
  userEvent,
  waitFor,
  within,
} from '@testing-library/react-native';
import { useGame, type UseGameResult } from '@/presentation/hooks/use-game';
import { GameScreen } from '@/presentation/screens/game-screen';
import { cardId, createLevelFromSpec } from '@tests/support/fixtures/engine';
import {
  BURIED_LOCK_SPEC,
  CAT,
  COLORS,
  FLOWERS,
  PETS,
  ROSE,
  TOP_LOCK_SPEC,
} from '@tests/support/fixtures/locks';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import { createDispatchSpy, makeServices, makeWrapper } from '@tests/support/ui/test-services';

async function renderGame() {
  const user = userEvent.setup();
  const level = createLevelFromSpec(TOP_LOCK_SPEC);
  const spy = createDispatchSpy();
  const Wrapper = makeWrapper(makeServices([level], null, spy.wrapSession));
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={level.id} />
      </Wrapper>
    </TestSafeArea>,
  );
  await screen.findByTestId(`tableau-card-${COLORS}`);
  return { user, spy };
}

const moves = () => within(screen.getByTestId('moves-pill')).getAllByText(/\d+/)[0]?.props.children;

describe('GameScreen locked cards', () => {
  it('shows a locked card with its key count, and a key as a mark on its card back', async () => {
    await renderGame();

    const lock = screen.getByTestId(`tableau-card-${COLORS}`);
    expect(within(lock).getByText('0 / 2')).toBeTruthy();
    expect(within(lock).queryByText('Colors')).toBeNull();
    expect(screen.getByTestId(`tableau-card-${CAT}-back-lock-mark`)).toBeTruthy();
  });

  it('answers a tap on a locked card with a hint, no move and no selection', async () => {
    const { user, spy } = await renderGame();
    const before = moves();

    await user.press(screen.getByTestId(`tableau-card-${COLORS}`));

    expect(await screen.findByText('Needs 2 more keys.')).toBeTruthy();
    expect(spy.dispatched).toEqual([]);
    expect(moves()).toBe(before);
  });

  it('keeps the selection when a locked card is tapped', async () => {
    const { user } = await renderGame();
    await user.press(screen.getByTestId(`tableau-card-${PETS}`));

    await user.press(screen.getByTestId(`tableau-card-${COLORS}`));

    expect(await screen.findByText('Needs 2 more keys.')).toBeTruthy();
    await user.press(screen.getByTestId('foundation-slot-0'));
    await waitFor(() => expect(screen.queryByTestId(`tableau-card-${PETS}`)).toBeNull());
  });

  it('counts a flipped key, then shows the lock opened', async () => {
    const { user } = await renderGame();

    await user.press(screen.getByTestId(`tableau-card-${PETS}`));
    await user.press(screen.getByTestId('foundation-slot-0'));
    expect(
      await within(screen.getByTestId(`tableau-card-${COLORS}`)).findByText('1 / 2'),
    ).toBeTruthy();

    await user.press(screen.getByTestId(`tableau-card-${FLOWERS}`));
    await user.press(screen.getByTestId('foundation-slot-1'));

    await waitFor(() =>
      expect(within(screen.getByTestId(`tableau-card-${COLORS}`)).getByText('Colors')).toBeTruthy(),
    );
    expect(within(screen.getByTestId(`tableau-card-${COLORS}`)).queryByText('2 / 2')).toBeNull();
    await act(async () => undefined);
  });
});

/** Activates the Flowers card, which turns Rose face-up and so collects it. */
async function collectRose(result: { readonly current: UseGameResult }) {
  await act(async () => result.current.commands.pressCard(cardId(FLOWERS)));
  await act(async () => result.current.commands.pressFoundationSlot(0));
}

describe('useGame key flights', () => {
  it('starts a flight to the lock when a move collects a key, and ends it when told', async () => {
    const level = createLevelFromSpec(TOP_LOCK_SPEC);
    const { result } = await renderHook(() => useGame(level.id), {
      wrapper: makeWrapper(makeServices([level])),
    });
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));
    expect(result.current.cues.keyFlights).toEqual([]);

    await collectRose(result);

    await waitFor(() => expect(result.current.cues.keyFlights).toHaveLength(1));
    const [flight] = result.current.cues.keyFlights;
    expect(flight).toMatchObject({
      keyCardId: ROSE,
      lockCardId: COLORS,
      color: 'red',
      lockBuried: false,
    });

    await act(async () => result.current.cues.onKeyFlightDone(flight?.id ?? -1));
    expect(result.current.cues.keyFlights).toEqual([]);
  });

  it('flies to the strip of a lock that is still buried', async () => {
    const level = createLevelFromSpec(BURIED_LOCK_SPEC);
    const { result } = await renderHook(() => useGame(level.id), {
      wrapper: makeWrapper(makeServices([level])),
    });
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));

    await act(async () => result.current.commands.pressCard(cardId(COLORS)));
    await act(async () => result.current.commands.pressFoundationSlot(0));

    await waitFor(() => expect(result.current.cues.keyFlights).toHaveLength(1));
    expect(result.current.cues.keyFlights[0]).toMatchObject({
      keyCardId: CAT,
      lockCardId: PETS,
      lockBuried: true,
    });
  });

  it('starts no flight when an undo takes the key back', async () => {
    const level = createLevelFromSpec(TOP_LOCK_SPEC);
    const { result } = await renderHook(() => useGame(level.id), {
      wrapper: makeWrapper(makeServices([level])),
    });
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));
    await collectRose(result);
    await waitFor(() => expect(result.current.cues.keyFlights).toHaveLength(1));

    await act(async () => result.current.commands.undo());

    expect(result.current.cues.keyFlights).toEqual([]);
  });
});
