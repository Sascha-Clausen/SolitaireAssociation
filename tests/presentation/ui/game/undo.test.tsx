import { render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { GameScreen } from '@/presentation/screens/game-screen';
import {
  categoryCardId,
  createLevelFromSpec,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

const FLOWERS = categoryCardId('flowers');
const TULIP = wordCardId('flowers', 'Tulip');
const ROSE = wordCardId('flowers', 'Rose');
const DOG = wordCardId('pets', 'Dog');
const CAT = wordCardId('pets', 'Cat');
const PETS = categoryCardId('pets');

const UNDO_SPEC: LevelSpec = {
  id: 'level-undo',
  name: 'Undo Level',
  moves: 10,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [[TULIP, FLOWERS], [DOG]],
  drawPile: [PETS, CAT, ROSE],
};

async function renderGame() {
  const user = userEvent.setup();
  const level = createLevelFromSpec(UNDO_SPEC);
  const Wrapper = makeWrapper(makeServices([level]));
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={level.id} />
      </Wrapper>
    </TestSafeArea>,
  );
  await screen.findByText('Undo Level');
  return user;
}

const undoButton = () => screen.getByTestId('undo-button');

const isSelected = (testID: string) =>
  (StyleSheet.flatten(screen.getByTestId(testID).props.style)?.borderWidth ?? 0) > 1;

describe('GameScreen undo', () => {
  it('shows a disabled Undo button in the bar under the board after loading', async () => {
    await renderGame();

    expect(within(screen.getByTestId('game-action-bar')).getByTestId('undo-button')).toBe(
      undoButton(),
    );
    expect(undoButton()).toBeDisabled();
  });

  it('takes back a draw, keeps the move spent and says so', async () => {
    const user = await renderGame();
    await user.press(screen.getByTestId('draw-pile-button'));
    expect(await screen.findByTestId(`waste-card-${ROSE}`)).toBeTruthy();
    await waitFor(() => expect(undoButton()).toBeEnabled());

    await user.press(undoButton());

    await waitFor(() => expect(screen.queryByTestId(`waste-card-${ROSE}`)).toBeNull());
    expect(screen.getByText('9')).toBeTruthy();
    expect(within(screen.getByTestId('board-area')).getByText('Move undone.')).toBeTruthy();
    await waitFor(() => expect(undoButton()).toBeDisabled());
  });

  it('skips an incorrect association and takes back the card move before it', async () => {
    const user = await renderGame();
    await user.press(screen.getByTestId(`tableau-card-${FLOWERS}`));
    await user.press(screen.getByTestId('foundation-slot-0'));
    expect(await screen.findByText('0 / 2')).toBeTruthy();
    await user.press(screen.getByTestId(`tableau-card-${DOG}`));
    await user.press(screen.getByTestId('foundation-slot-0'));
    expect(await screen.findByText('Dog does not belong to Flowers.')).toBeTruthy();

    await user.press(undoButton());

    expect(await screen.findByTestId(`tableau-card-${FLOWERS}`)).toBeTruthy();
    expect(within(screen.getByTestId('foundation-slot-0')).getByText('+')).toBeTruthy();
    expect(screen.getByText('8')).toBeTruthy();
  });

  it('clears the selection on undo', async () => {
    const user = await renderGame();
    await user.press(screen.getByTestId('draw-pile-button'));
    await waitFor(() => expect(undoButton()).toBeEnabled());
    await user.press(screen.getByTestId(`tableau-card-${DOG}`));
    expect(isSelected(`tableau-card-${DOG}`)).toBe(true);

    await user.press(undoButton());

    await waitFor(() => expect(isSelected(`tableau-card-${DOG}`)).toBe(false));
  });
});
