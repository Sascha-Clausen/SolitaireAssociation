import { act, render, screen, userEvent } from '@testing-library/react-native';
import * as cardRects from '@/presentation/components/card-rects';
import { BURST_PIECES, burstPose, starScale } from '@/presentation/layout/win-burst-pose';
import { GameScreen } from '@/presentation/screens/game-screen';
import { cardId, categoryCardId, createFixture, wordCardId } from '@tests/support/fixtures/engine';
import { savedGame, solveFixtureLevel } from '@tests/support/fixtures/generation';
import { fakeBoardRects, measureEveryView } from '@tests/support/ui/board-rects';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const { level } = createFixture({
  categories: [{ id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] }],
  tableau: [[categoryCardId('flowers')], [wordCardId('flowers', 'Tulip')]],
  drawPile: [wordCardId('flowers', 'Rose')],
});
const FLOWERS = cardId(categoryCardId('flowers'));
const TULIP = cardId(wordCardId('flowers', 'Tulip'));
const ROSE = cardId(wordCardId('flowers', 'Rose'));

beforeEach(() => {
  const rects = fakeBoardRects();
  jest.spyOn(cardRects, 'useBoardRects').mockReturnValue(rects);
});

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

async function renderGame(completed = false) {
  jest.useFakeTimers();
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  const saved = completed ? savedGame(level, solveFixtureLevel(level).finalState) : undefined;
  const Wrapper = makeWrapper(makeServices([level], saved));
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

type User = Awaited<ReturnType<typeof renderGame>>;

async function win(user: User) {
  await user.press(screen.getByTestId(`tableau-card-${FLOWERS}`));
  await user.press(screen.getByTestId('foundation-slot-0'));
  await user.press(screen.getByTestId(`tableau-card-${TULIP}`));
  await user.press(screen.getByTestId('foundation-slot-0'));
  await user.press(screen.getByTestId('draw-pile-button'));
  await user.press(screen.getByTestId(`waste-card-${ROSE}`));
  await user.press(screen.getByTestId('foundation-slot-0'));
}

const dialog = () => screen.queryByTestId('level-completed-overlay');

describe('winning a level (docs/game-rules.md §12.2)', () => {
  it('bursts first, then opens the dialog with its star', async () => {
    const user = await renderGame();

    await win(user);

    expect(screen.getByTestId('win-shield')).toBeTruthy();
    expect(screen.getAllByTestId('win-burst-piece')).toHaveLength(24);
    expect(dialog()).toBeNull();
    await act(async () => jest.advanceTimersByTime(2500));
    expect(dialog()).toBeTruthy();
    expect(screen.getByTestId('completion-star')).toBeTruthy();
    expect(screen.queryByTestId('win-shield')).toBeNull();
  });

  it('bursts from the slot as the board itself measures it', async () => {
    jest.restoreAllMocks();
    const stopMeasuring = measureEveryView();
    const user = await renderGame();

    await win(user);

    expect(screen.getAllByTestId('win-burst-piece')).toHaveLength(24);
    stopMeasuring();
  });

  it('opens the dialog at once on a tap', async () => {
    const user = await renderGame();
    await win(user);

    await user.press(screen.getByTestId('win-shield'));

    expect(dialog()).toBeTruthy();
    expect(screen.queryByTestId('win-burst-piece')).toBeNull();
  });

  it('opens a loaded completed game at once, without a burst', async () => {
    await renderGame(true);

    expect(dialog()).toBeTruthy();
    expect(screen.queryByTestId('win-burst-piece')).toBeNull();
  });
});

describe('win poses', () => {
  it('starts each piece at the slot and fades it out at the end', () => {
    expect(burstPose(0, BURST_PIECES[1])).toMatchObject({ translateX: 0, opacity: 1 });
    expect(burstPose(1, BURST_PIECES[1]).opacity).toBe(0);
  });

  it('pops the star to 1.25 and rests at 1', () => {
    expect(starScale(0)).toBe(0);
    expect(starScale(0.65)).toBeCloseTo(1.25);
    expect(starScale(1)).toBe(1);
  });
});
