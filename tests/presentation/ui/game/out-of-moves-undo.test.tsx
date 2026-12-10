import { act, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import type { UndoMode } from '@/application/undo-mode';
import { GameScreen } from '@/presentation/screens/game-screen';
import {
  categoryCardId,
  createLevelFromSpec,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

const ROSE = wordCardId('flowers', 'Rose');

const ONE_MOVE_SPEC: LevelSpec = {
  id: 'level-one-move-undo',
  name: 'One Move Undo Level',
  moves: 1,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [
    [wordCardId('flowers', 'Tulip'), categoryCardId('flowers')],
    [wordCardId('pets', 'Dog')],
  ],
  drawPile: [categoryCardId('pets'), wordCardId('pets', 'Cat'), ROSE],
};

async function runOutOfMoves(undoMode: UndoMode) {
  const user = userEvent.setup();
  const level = createLevelFromSpec(ONE_MOVE_SPEC);
  const services = makeServices([level], null, undefined, undoMode);
  const Wrapper = makeWrapper(services);
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={level.id} />
      </Wrapper>
    </TestSafeArea>,
  );
  await screen.findByText('One Move Undo Level');
  await user.press(screen.getByTestId('draw-pile-button'));
  await waitFor(() => expect(screen.getByTestId('out-of-moves-overlay')).toBeVisible());
  return { user, services };
}

describe('Undo on the out-of-moves overlay', () => {
  it('is offered first in refund mode and returns to play with the move back', async () => {
    const { user } = await runOutOfMoves('refund');

    const buttons = screen
      .getAllByRole('button')
      .filter((button) =>
        ['out-of-moves-undo-button', 'grant-moves-button'].includes(button.props.testID),
      );
    expect(buttons.map((button) => button.props.testID)).toEqual([
      'out-of-moves-undo-button',
      'grant-moves-button',
    ]);

    await user.press(screen.getByTestId('out-of-moves-undo-button'));

    await waitFor(() => expect(screen.queryByTestId('out-of-moves-overlay')).toBeNull());
    expect(screen.queryByTestId(`waste-card-${ROSE}`)).toBeNull();
    expect(screen.getByText('1')).toBeTruthy();
  });

  it('is not offered in charge mode', async () => {
    await runOutOfMoves('charge');

    expect(screen.queryByTestId('out-of-moves-undo-button')).toBeNull();
    expect(screen.getByTestId('grant-moves-button')).toBeTruthy();
  });

  it('is offered once the Undo option switches to refund mid-game', async () => {
    const { services } = await runOutOfMoves('charge');

    await act(async () => {
      await services.options.set({ ...services.options.get(), undoMode: 'refund' });
    });

    expect(await screen.findByTestId('out-of-moves-undo-button')).toBeTruthy();
  });
});
