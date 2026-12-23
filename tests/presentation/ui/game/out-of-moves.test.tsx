import { act, render, renderHook, screen, userEvent, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { useGame } from '@/presentation/hooks/use-game';
import { GameScreen } from '@/presentation/screens/game-screen';
import { en as strings } from '@/presentation/i18n/strings-en';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import {
  cardId,
  categoryCardId,
  createLevelFromSpec,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

const FLOWERS = categoryCardId('flowers');
const TULIP = wordCardId('flowers', 'Tulip');
const ROSE = wordCardId('flowers', 'Rose');
const DOG = wordCardId('pets', 'Dog');
const CAT = wordCardId('pets', 'Cat');
const PETS = categoryCardId('pets');

/** One move only: the first draw (Rose) runs the budget out. Cat is drawn after a grant. */
const ONE_MOVE_SPEC: LevelSpec = {
  name: 'One Move Level',
  moves: 1,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [[TULIP, FLOWERS], [DOG]],
  drawPile: [PETS, CAT, ROSE],
};

async function renderOneMoveGame() {
  const user = userEvent.setup();
  const level = createLevelFromSpec(ONE_MOVE_SPEC);
  const Wrapper = makeWrapper(makeServices([level]));
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={level.id} />
      </Wrapper>
    </TestSafeArea>,
  );
  await screen.findByText('Custom');
  return user;
}

async function runOutOfMoves(user: ReturnType<typeof userEvent.setup>) {
  await user.press(screen.getByTestId('draw-pile-button'));
  await waitFor(() => expect(screen.getByTestId('out-of-moves-overlay')).toBeVisible());
}

function isSelected(testID: string): boolean {
  return (StyleSheet.flatten(screen.getByTestId(testID).props.style)?.borderWidth ?? 0) > 1;
}

describe('GameScreen out of moves', () => {
  it('overlay appears at zero moves', async () => {
    const user = await renderOneMoveGame();
    expect(screen.queryByTestId('out-of-moves-overlay')).toBeNull();

    await runOutOfMoves(user);

    expect(screen.getByText('0')).toBeTruthy();
    expect(screen.getByTestId(`waste-card-${ROSE}`)).toBeTruthy();
  });

  it('grant adds five moves and hides the overlay', async () => {
    const user = await renderOneMoveGame();
    await runOutOfMoves(user);

    await user.press(screen.getByTestId('grant-moves-button'));

    await waitFor(() => expect(screen.queryByTestId('out-of-moves-overlay')).toBeNull());
    expect(screen.getByText('5')).toBeTruthy();
    expect(await screen.findByText(strings.feedback.movesGranted(5))).toBeTruthy();
    expect(screen.getByText('+5 moves added.')).toBeTruthy();
  });

  it('play continues after granting', async () => {
    const user = await renderOneMoveGame();
    await runOutOfMoves(user);
    await user.press(screen.getByTestId('grant-moves-button'));
    await waitFor(() => expect(screen.queryByTestId('out-of-moves-overlay')).toBeNull());

    await user.press(screen.getByTestId('draw-pile-button'));

    expect(await screen.findByTestId(`waste-card-${CAT}`)).toBeTruthy();
    // Rose stays visible under Cat in the fanned waste, but only the top card is playable.
    expect(screen.getByTestId(`waste-card-${ROSE}`)).toBeDisabled();
    expect(screen.getByTestId(`waste-card-${CAT}`)).toBeEnabled();
    expect(screen.getByText('4')).toBeTruthy();
  });

  it('gameplay is rejected before granting', async () => {
    const user = await renderOneMoveGame();
    await runOutOfMoves(user);

    await user.press(screen.getByTestId(`tableau-card-${FLOWERS}`));
    await user.press(screen.getByTestId(`waste-card-${ROSE}`));
    await user.press(screen.getByTestId('foundation-slot-0'));
    await user.press(screen.getByTestId('draw-pile-button'));

    expect(isSelected(`tableau-card-${FLOWERS}`)).toBe(false);
    expect(isSelected(`waste-card-${ROSE}`)).toBe(false);
    expect(screen.getByText('0')).toBeTruthy();
    expect(screen.getByTestId(`waste-card-${ROSE}`)).toBeTruthy();
    expect(screen.getByTestId('out-of-moves-overlay')).toBeVisible();
  });
});

describe('useGame out of moves', () => {
  it('ignores card, column, and slot taps until moves are granted', async () => {
    const level = createLevelFromSpec(ONE_MOVE_SPEC);
    const services = makeServices([level]);
    const { result } = await renderHook(() => useGame(level.id), {
      wrapper: makeWrapper(services),
    });
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));

    await act(async () => result.current.commands.draw());
    await waitFor(() => expect(result.current.board.state?.status).toBe(GAME_STATUS.OUT_OF_MOVES));
    const stuck = result.current.board.state;

    await act(async () => result.current.commands.pressCard(cardId(FLOWERS)));
    expect(result.current.board.selectedCardId).toBeNull();
    await act(async () => result.current.commands.pressCard(cardId(ROSE)));
    expect(result.current.board.selectedCardId).toBeNull();
    await act(async () => result.current.commands.pressColumn(1));
    await act(async () => result.current.commands.pressFoundationSlot(0));
    expect(result.current.board.state).toBe(stuck);

    await act(async () => result.current.commands.grantMoves());
    await waitFor(() => expect(result.current.board.state?.status).toBe(GAME_STATUS.PLAYING));
    expect(result.current.board.state?.movesRemaining).toBe(5);

    await act(async () => result.current.commands.pressCard(cardId(FLOWERS)));
    expect(result.current.board.selectedCardId).toBe(FLOWERS);
  });
});
