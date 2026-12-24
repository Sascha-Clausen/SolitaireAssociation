import { act, render, screen, userEvent } from '@testing-library/react-native';
import { GameScreen } from '@/presentation/screens/game-screen';
import {
  cardId,
  categoryCardId,
  createEngineFixture,
  wordCardId,
} from '@tests/support/fixtures/engine';
import { measureEveryView } from '@tests/support/ui/board-rects';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const FLOWERS = cardId(categoryCardId('flowers'));
const TULIP = cardId(wordCardId('flowers', 'Tulip'));
const RED = cardId(wordCardId('colors', 'Red'));

let stopMeasuring: () => void;
beforeEach(() => {
  stopMeasuring = measureEveryView();
  jest.useFakeTimers();
});
afterEach(() => {
  stopMeasuring();
  jest.useRealTimers();
});

async function renderGame() {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime, delay: 0 });
  const { level } = createEngineFixture();
  const Wrapper = makeWrapper(makeServices([level]));
  await render(
    <TestSafeArea>
      <Wrapper>
        <GameScreen levelId={level.id} />
      </Wrapper>
    </TestSafeArea>,
  );
  await screen.findByTestId('board-area');
  return user;
}

/** Every other flight test fakes the registry; here the board measures its own views. */
describe('a flight on the real board (docs/game-rules.md §5.6)', () => {
  it('draws the flying card from the first flight on, and shows the slot when it lands', async () => {
    const user = await renderGame();

    await user.press(screen.getByTestId(`tableau-card-${FLOWERS}`));
    await user.press(screen.getByTestId('foundation-slot-0'));

    expect(screen.getByTestId(`card-travel-${FLOWERS}`)).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(400));
    expect(screen.queryByTestId(`card-travel-${FLOWERS}`)).toBeNull();
    expect(screen.getByTestId('foundation-category-0')).toBeTruthy();
  });

  it('keeps the empty look of a column until a card flying back lands', async () => {
    const user = await renderGame();
    await user.press(screen.getByTestId(`tableau-card-${FLOWERS}`));
    await user.press(screen.getByTestId('foundation-slot-0'));
    // The last card of its column.
    await user.press(screen.getByTestId(`tableau-card-${TULIP}`));
    await user.press(screen.getByTestId('foundation-slot-0'));

    await user.press(screen.getByTestId('undo-button'));

    expect(screen.getByTestId('tableau-emptied-0')).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(400));
    expect(screen.queryByTestId('tableau-emptied-0')).toBeNull();
  });

  it('ends the flight when another card is selected', async () => {
    const user = await renderGame();
    await user.press(screen.getByTestId(`tableau-card-${FLOWERS}`));
    await user.press(screen.getByTestId('foundation-slot-0'));

    await user.press(screen.getByTestId(`tableau-card-${RED}`));

    expect(screen.queryByTestId(`card-travel-${FLOWERS}`)).toBeNull();
  });
});
