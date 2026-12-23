import { act, render, screen, userEvent, waitFor, within } from '@testing-library/react-native';
import { GameScreen } from '@/presentation/screens/game-screen';
import { createLevelFromSpec } from '@tests/support/fixtures/engine';
import {
  APPLE,
  BLUE,
  CAT,
  COLORS,
  DOG,
  FLOWERS,
  FRUITS,
  PEAR,
  PETS,
  RED,
  ROSE,
  STUCK_SPEC,
  TULIP,
} from '@tests/support/fixtures/stuck';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import { makeServices, makeWrapper, withUiLanguage } from '@tests/support/ui/test-services';

const STUCK_HINT = 'Stuck? Send a category back. Its words are kept.';
const PICK_HINT = 'Tap a slot to send back its category.';

async function renderGame({ german = false } = {}) {
  const user = userEvent.setup();
  const level = createLevelFromSpec(STUCK_SPEC);
  const services = makeServices([level]);
  const Wrapper = makeWrapper(german ? withUiLanguage(services, 'de') : services);
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={level.id} />
      </Wrapper>
    </TestSafeArea>,
  );
  await screen.findByText(german ? 'Eigenes Spiel' : 'Custom');
  return user;
}

type User = Awaited<ReturnType<typeof renderGame>>;

/** Activates Colors (with Blue) into the only slot, which leaves the player stuck. */
async function getStuck(user: User) {
  await user.press(screen.getByTestId(`tableau-card-${COLORS}`));
  await user.press(screen.getByTestId('foundation-slot-0'));
  await screen.findByTestId('send-back-button');
}

const sendBackButton = () => screen.getByTestId('send-back-button');
const slot = () => screen.getByTestId('foundation-slot-0');
const board = () => within(screen.getByTestId('board-area'));

async function sendBack(user: User) {
  await user.press(sendBackButton());
  await user.press(slot());
  await waitFor(() => expect(screen.queryByTestId('send-back-button')).toBeNull());
}

async function draw(user: User, times: number) {
  for (let count = 0; count < times; count += 1) {
    await user.press(screen.getByTestId('draw-pile-button'));
    await waitFor(() => expect(screen.getByText(String(38 - count - 1))).toBeTruthy());
  }
}

describe('GameScreen Send back', () => {
  it('shows the hint and the button next to Undo only while stuck', async () => {
    const user = await renderGame();
    expect(screen.queryByTestId('send-back-button')).toBeNull();
    expect(screen.queryByText(STUCK_HINT)).toBeNull();

    await getStuck(user);

    const bar = within(screen.getByTestId('game-action-bar'));
    expect(bar.getByTestId('undo-button')).toBeTruthy();
    expect(bar.getByText('Send back')).toBeTruthy();
    expect(board().getByText(STUCK_HINT)).toBeTruthy();
  });

  it('cancels the pick on a second tap, at no cost', async () => {
    const user = await renderGame();
    await getStuck(user);

    await user.press(sendBackButton());

    expect(sendBackButton()).toBeSelected();
    expect(board().getByText(PICK_HINT)).toBeTruthy();

    await user.press(sendBackButton());

    expect(sendBackButton()).not.toBeSelected();
    expect(board().getByText(STUCK_HINT)).toBeTruthy();
    expect(screen.getByText('39')).toBeTruthy();
  });

  it('cancels the pick on a card tap, without selecting the card', async () => {
    const user = await renderGame();
    await getStuck(user);
    await user.press(sendBackButton());

    await user.press(screen.getByTestId(`tableau-card-${DOG}`));
    await user.press(screen.getByTestId(`tableau-card-${TULIP}`));

    // Had Dog been selected, the Tulip tap would have been a rejected move.
    expect(sendBackButton()).not.toBeSelected();
    expect(screen.queryByText('That move is not allowed.')).toBeNull();
    expect(screen.getByText('39')).toBeTruthy();
  });

  it('cancels the pick on a draw pile tap, without drawing', async () => {
    const user = await renderGame();
    await getStuck(user);
    await user.press(sendBackButton());

    await user.press(screen.getByTestId('draw-pile-button'));

    expect(sendBackButton()).not.toBeSelected();
    expect(screen.getByText('39')).toBeTruthy();
  });

  it('empties the tapped slot for one move', async () => {
    const user = await renderGame();
    await getStuck(user);

    await sendBack(user);

    expect(screen.getByText('38')).toBeTruthy();
    expect(within(slot()).getByText('+')).toBeTruthy();
    await waitFor(() => {
      expect(screen.queryByText(STUCK_HINT)).toBeNull();
      expect(screen.queryByText(PICK_HINT)).toBeNull();
    });
  });

  it('brings the card back last, with its count and the stack mark', async () => {
    const user = await renderGame();
    await getStuck(user);
    await sendBack(user);

    await draw(user, 4);

    const card = `waste-card-${COLORS}`;
    expect(within(screen.getByTestId(card)).getByText('1 / 2')).toBeTruthy();
    expect(screen.getByTestId(`${card}-stack-mark`, { includeHiddenElements: true })).toBeTruthy();
  });

  it('gives the slot and the stuck hint back on Undo', async () => {
    const user = await renderGame();
    await getStuck(user);
    await sendBack(user);

    await user.press(screen.getByTestId('undo-button'));

    await screen.findByTestId('send-back-button');
    expect(within(slot()).getByText('Colors')).toBeTruthy();
    expect(board().getByText('Move undone.')).toBeTruthy();
    // The brief hint covers the stuck hint, which returns afterwards.
    await waitFor(() => expect(board().getByText(STUCK_HINT)).toBeTruthy(), { timeout: 4000 });
  });

  it('shows the pick hint at once, also over a brief hint', async () => {
    const user = await renderGame();
    await getStuck(user);
    await sendBack(user);
    await user.press(screen.getByTestId('undo-button'));
    await screen.findByTestId('send-back-button');
    expect(board().getByText('Move undone.')).toBeTruthy();

    await user.press(sendBackButton());

    expect(board().getByText(PICK_HINT)).toBeTruthy();
    expect(board().queryByText('Move undone.')).toBeNull();
  });

  it('ends the pick on Undo', async () => {
    const user = await renderGame();
    await getStuck(user);
    await user.press(sendBackButton());

    await act(async () => {
      await user.press(screen.getByTestId('undo-button'));
    });

    await waitFor(() => expect(screen.queryByTestId('send-back-button')).toBeNull());
    expect(screen.queryByText(PICK_HINT)).toBeNull();
    expect(screen.getByTestId(`tableau-card-${BLUE}`)).toBeTruthy();
  });

  it('rings the occupied slot only while picking', async () => {
    const user = await renderGame();
    const target = () => screen.queryByTestId('foundation-slot-0-target');
    await getStuck(user);
    expect(target()).toBeNull();

    await user.press(sendBackButton());
    expect(target()).not.toBeNull();

    await user.press(sendBackButton());
    expect(target()).toBeNull();

    await sendBack(user);
    expect(target()).toBeNull();
  });

  it('keeps the short hint and no button when stuck with no occupied slot', async () => {
    // Every category card is face down under a word, and the words on top and in the draw pile do
    // not match.
    const level = createLevelFromSpec({
      ...STUCK_SPEC,
      tableau: [
        [PETS, COLORS, RED, BLUE, CAT, DOG],
        [FLOWERS, FRUITS, PEAR, ROSE, TULIP],
      ],
      drawPile: [APPLE],
      faceUp: {},
    });
    const services = makeServices([level]);
    const Wrapper = makeWrapper(services);
    await render(
      <TestSafeArea>
        <Wrapper>
          <GameScreen levelId={level.id} />
        </Wrapper>
      </TestSafeArea>,
    );
    await screen.findByText('Custom');

    expect(board().getByText('No useful moves left.')).toBeTruthy();
    expect(screen.queryByTestId('send-back-button')).toBeNull();
  });

  it('speaks German', async () => {
    const user = await renderGame({ german: true });
    await getStuck(user);

    expect(within(sendBackButton()).getByText('Zurücklegen')).toBeTruthy();
    expect(
      board().getByText('Festgefahren? Lege eine Kategorie zurück. Ihre Wörter bleiben erhalten.'),
    ).toBeTruthy();

    await user.press(sendBackButton());

    expect(board().getByText('Tippe auf ein Feld, um seine Kategorie zurückzulegen.')).toBeTruthy();
  });
});
