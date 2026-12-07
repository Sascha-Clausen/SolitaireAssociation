import {
  act,
  render,
  renderHook,
  screen,
  userEvent,
  waitFor,
  within,
} from '@testing-library/react-native';
import type { GameState } from '@/domain/models/game-state';
import { GameScreen } from '@/presentation/screens/game-screen';
import { TestSafeArea } from '@tests/support/ui/test-utils';
import { useGame, type UseGameResult } from '@/presentation/hooks/use-game';
import { strings } from '@/presentation/strings';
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

/**
 * The flowers category card sits on a face-down Tulip in column 0. Rose is the first card drawn.
 * Two foundation slots start empty.
 */
const FOUNDATION_SPEC: LevelSpec = {
  id: 'level-foundation',
  name: 'Foundation Level',
  moves: 20,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [[TULIP, FLOWERS], [DOG], [CAT]],
  drawPile: [categoryCardId('pets'), ROSE],
};

/**
 * Column 0 holds a category stack: the face-up Flowers card covered only by Tulip, on top of a
 * face-down Cat. Two foundation slots start empty.
 */
const CATEGORY_STACK_SPEC: LevelSpec = {
  id: 'level-category-stack',
  name: 'Category Stack Level',
  moves: 20,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [[CAT, FLOWERS, TULIP], [DOG], [categoryCardId('pets')]],
  drawPile: [ROSE],
  faceUp: { [FLOWERS]: true },
};

/**
 * Column 0 holds a word stack: Tulip and Rose on top of a face-down Cat. Flowers sits on top of
 * column 1, so it can be activated first. Three Flowers words keep the category incomplete.
 */
const WORD_STACK_SPEC: LevelSpec = {
  id: 'level-word-stack',
  name: 'Word Stack Level',
  moves: 20,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose', 'Daisy'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [[CAT, TULIP, ROSE], [FLOWERS], [DOG, categoryCardId('pets')]],
  drawPile: [wordCardId('flowers', 'Daisy')],
  faceUp: { [FLOWERS]: true, [TULIP]: true, [ROSE]: true },
};

/**
 * Column 0 is a flowers category stack: the Flowers card with Tulip and Rose on top. Column 1
 * holds a face-down pets card. Two foundation slots start empty.
 */
const CATEGORY_RUN_SPEC: LevelSpec = {
  id: 'level-category-run',
  name: 'Category Run Level',
  moves: 20,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose', 'Daisy'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [[FLOWERS, TULIP, ROSE], [CAT, categoryCardId('pets')], [DOG]],
  drawPile: [wordCardId('flowers', 'Daisy')],
  faceUp: { [FLOWERS]: true, [TULIP]: true, [ROSE]: true, [categoryCardId('pets')]: true },
};

type GameResult = { readonly current: UseGameResult };

async function renderFoundationGame() {
  const level = createLevelFromSpec(FOUNDATION_SPEC);
  const services = makeServices([level]);
  const rendered = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(rendered.result.current.phase).toBe('ready'));
  return rendered;
}

function currentState(result: GameResult): GameState {
  const state = result.current.state;
  if (state === null) {
    throw new Error('Expected a loaded game state.');
  }
  return state;
}

async function settle(result: GameResult, run: () => void) {
  await act(async () => {
    run();
  });
  await waitFor(() => expect(result.current.busy).toBe(false));
}

async function placeInSlot(result: GameResult, id: string, slotIndex: number) {
  await settle(result, () => result.current.pressCard(cardId(id)));
  expect(result.current.selectedCardId).toBe(id);
  await settle(result, () => result.current.pressFoundationSlot(slotIndex));
}

describe('useGame foundation', () => {
  it('activate a category from the tableau', async () => {
    const { result } = await renderFoundationGame();
    const before = currentState(result);

    await placeInSlot(result, FLOWERS, 0);

    const after = currentState(result);
    expect(after.foundation[0].categoryCardId).toBe(FLOWERS);
    expect(after.movesRemaining).toBe(before.movesRemaining - 1);
    expect(result.current.selectedCardId).toBeNull();
  });

  it('assign a correct word', async () => {
    const { result } = await renderFoundationGame();
    await placeInSlot(result, FLOWERS, 0);
    const before = currentState(result);

    await placeInSlot(result, TULIP, 0);

    const after = currentState(result);
    expect(after.foundation[0].assignedWordIds).toHaveLength(
      before.foundation[0].assignedWordIds.length + 1,
    );
    expect(after.foundation[0].assignedWordIds).toContain(TULIP);
    expect(after.movesRemaining).toBe(before.movesRemaining - 1);
    expect(result.current.selectedCardId).toBeNull();
  });

  it('assign from the waste', async () => {
    const { result } = await renderFoundationGame();
    await placeInSlot(result, FLOWERS, 0);
    await settle(result, () => result.current.draw());
    const before = currentState(result);
    expect(before.wastePile).toEqual([ROSE]);

    await placeInSlot(result, ROSE, 0);

    const after = currentState(result);
    expect(after.wastePile).toEqual([]);
    expect(after.foundation[0].assignedWordIds).toEqual([ROSE]);
    expect(after.movesRemaining).toBe(before.movesRemaining - 1);
  });

  it('incorrect association', async () => {
    const { result } = await renderFoundationGame();
    await placeInSlot(result, FLOWERS, 0);
    const before = currentState(result);

    await placeInSlot(result, DOG, 0);

    const after = currentState(result);
    expect(after.movesRemaining).toBe(before.movesRemaining - 1);
    expect(after.tableau[1]).toEqual([DOG]);
    expect(after.foundation[0].assignedWordIds).toEqual([]);
    expect(result.current.feedback?.message).toContain('does not belong to');
    expect(result.current.feedback?.message).toBe('Dog does not belong to Flowers.');
    expect(result.current.selectedCardId).toBeNull();
  });

  it('category completion frees the slot', async () => {
    const { result } = await renderFoundationGame();
    await placeInSlot(result, FLOWERS, 0);
    await placeInSlot(result, TULIP, 0);
    await settle(result, () => result.current.draw());
    await placeInSlot(result, ROSE, 0);

    const after = currentState(result);
    expect(after.completedCategoryIds).toContain('flowers');
    expect(after.foundation[0].categoryCardId).toBeNull();
    expect(after.foundation[0].assignedWordIds).toEqual([]);
    expect(result.current.feedback).toBeNull();
    expect(result.current.celebration?.categoryName).toBe('Flowers');
  });

  it('no selection is a no-op', async () => {
    const { result } = await renderFoundationGame();
    const before = currentState(result);

    await settle(result, () => result.current.pressFoundationSlot(0));

    expect(currentState(result)).toBe(before);
    expect(result.current.feedback).toBeNull();
  });

  it('invalid slot target costs zero moves', async () => {
    const { result } = await renderFoundationGame();
    const before = currentState(result);

    await placeInSlot(result, DOG, 1);

    const after = currentState(result);
    expect(after.movesRemaining).toBe(before.movesRemaining);
    expect(after.tableau).toEqual(before.tableau);
    expect(after.foundation).toEqual(before.foundation);
    expect(result.current.feedback?.message).toBe(strings.feedback.invalidMove);
    expect(result.current.selectedCardId).toBeNull();
  });
});

describe('GameScreen foundation taps', () => {
  async function renderGameScreen(spec: LevelSpec) {
    const level = createLevelFromSpec(spec);
    const Wrapper = makeWrapper(makeServices([level]));
    await render(
      <TestSafeArea>
        <Wrapper>
          <GameScreen levelId={level.id} />
        </Wrapper>
      </TestSafeArea>,
    );
    await screen.findByText(level.name);
    return level;
  }

  it('taps activate a category and show incorrect-association feedback', async () => {
    const user = userEvent.setup();
    await renderGameScreen(FOUNDATION_SPEC);

    await user.press(screen.getByTestId(`tableau-card-${FLOWERS}`));
    await user.press(screen.getByTestId('foundation-slot-0'));
    expect(await screen.findByText('0 / 2')).toBeTruthy();

    await user.press(screen.getByTestId(`tableau-card-${DOG}`));
    await user.press(screen.getByTestId('foundation-slot-0'));
    expect(await screen.findByText('Dog does not belong to Flowers.')).toBeTruthy();
  });

  it('taps move a category stack onto an empty slot with its words', async () => {
    const user = userEvent.setup();
    const level = await renderGameScreen(CATEGORY_STACK_SPEC);

    await user.press(screen.getByTestId(`tableau-card-${FLOWERS}`));
    expect(screen.getByTestId('foundation-slot-0')).toHaveProp(
      'accessibilityHint',
      strings.game.destinationHint,
    );
    await user.press(screen.getByTestId('foundation-slot-0'));

    const slot = screen.getByTestId('foundation-slot-0');
    expect(await within(slot).findByText('1 / 2')).toBeTruthy();
    expect(within(slot).getByText('Flowers')).toBeTruthy();
    const column0 = screen.getByTestId('tableau-column-0');
    expect(within(column0).queryByTestId(`tableau-card-${FLOWERS}`)).toBeNull();
    expect(within(column0).queryByTestId(`tableau-card-${TULIP}`)).toBeNull();
    expect(screen.getByLabelText(strings.game.movesRemaining(level.moves - 1))).toBeTruthy();
    expect(screen.queryByText(strings.feedback.invalidMove)).toBeNull();
  });

  it('taps move a word stack onto an active category slot as one move', async () => {
    const user = userEvent.setup();
    const level = await renderGameScreen(WORD_STACK_SPEC);

    await user.press(screen.getByTestId(`tableau-card-${FLOWERS}`));
    await user.press(screen.getByTestId('foundation-slot-0'));
    expect(await screen.findByText('0 / 3')).toBeTruthy();

    await user.press(screen.getByTestId(`tableau-card-${TULIP}`));
    await user.press(screen.getByTestId('foundation-slot-0'));

    const slot = screen.getByTestId('foundation-slot-0');
    expect(await within(slot).findByText('2 / 3')).toBeTruthy();
    const column0 = screen.getByTestId('tableau-column-0');
    expect(within(column0).queryByTestId(`tableau-card-${TULIP}`)).toBeNull();
    expect(within(column0).queryByTestId(`tableau-card-${ROSE}`)).toBeNull();
    expect(screen.getByLabelText(strings.game.movesRemaining(level.moves - 2))).toBeTruthy();
    expect(screen.queryByText(strings.feedback.invalidMove)).toBeNull();
  });

  it('a tap on a word in a category stack moves the whole category stack to an empty slot', async () => {
    const user = userEvent.setup();
    const level = await renderGameScreen(CATEGORY_RUN_SPEC);

    await user.press(screen.getByTestId(`tableau-card-${ROSE}`));
    await user.press(screen.getByTestId('foundation-slot-0'));

    const slot = screen.getByTestId('foundation-slot-0');
    expect(await within(slot).findByText('2 / 3')).toBeTruthy();
    expect(within(slot).getByText('Flowers')).toBeTruthy();
    const column0 = screen.getByTestId('tableau-column-0');
    expect(within(column0).queryByTestId(`tableau-card-${FLOWERS}`)).toBeNull();
    expect(within(column0).queryByTestId(`tableau-card-${TULIP}`)).toBeNull();
    expect(screen.getByLabelText(strings.game.movesRemaining(level.moves - 1))).toBeTruthy();
    expect(screen.queryByText(strings.feedback.invalidMove)).toBeNull();
  });
});
