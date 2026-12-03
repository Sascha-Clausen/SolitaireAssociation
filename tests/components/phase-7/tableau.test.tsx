import {
  act,
  render,
  renderHook,
  screen,
  userEvent,
  waitFor,
  within,
} from '@testing-library/react-native';
import { GameScreen } from '@/presentation/screens/game-screen';
import { TestSafeArea } from '../test-utils';
import type { GameState } from '@/domain/models/game-state';
import { TableauColumnView } from '@/presentation/components/tableau-column-view';
import { useGame, type UseGameResult } from '@/presentation/hooks/use-game';
import type { TableauColumnViewModel } from '@/presentation/selectors/game-view-model';
import { strings } from '@/presentation/strings';
import {
  cardId,
  categoryCardId,
  createLevelFromSpec,
  wordCardId,
  type LevelSpec,
} from '../../fixtures/engine';
import { makeServices, makeWrapper } from './test-services';

const EMPTY_COLUMN: TableauColumnViewModel = {
  columnIndex: 0,
  cards: [],
  isEmpty: true,
  topCardId: null,
  validDestination: false,
};

describe('tableau column view', () => {
  it('empty column calls onColumnPress', async () => {
    const onColumnPress = jest.fn();
    await render(
      <TableauColumnView
        column={EMPTY_COLUMN}
        cardWidth={60}
        cardHeight={84}
        onColumnPress={onColumnPress}
      />,
    );

    await userEvent.press(screen.getByTestId('tableau-column-0'));

    expect(onColumnPress).toHaveBeenCalledWith(0);
  });

  it('face-down cards are not pressable', async () => {
    const onCardPress = jest.fn();
    const column: TableauColumnViewModel = {
      columnIndex: 1,
      cards: [
        {
          id: cardId('word-a'),
          kind: 'word',
          label: 'Hidden',
          faceUp: false,
          selected: false,
          draggable: false,
          dragStackCardIds: [],
        },
        {
          id: cardId('word-b'),
          kind: 'word',
          label: 'Shown',
          faceUp: true,
          selected: false,
          draggable: false,
          dragStackCardIds: [],
        },
      ],
      isEmpty: false,
      topCardId: cardId('word-b'),
      validDestination: false,
    };
    await render(
      <TableauColumnView
        column={column}
        cardWidth={60}
        cardHeight={84}
        onCardPress={onCardPress}
      />,
    );

    await userEvent.press(screen.getByTestId('tableau-card-word-a'));
    expect(onCardPress).not.toHaveBeenCalled();

    await userEvent.press(screen.getByTestId('tableau-card-word-b'));
    expect(onCardPress).toHaveBeenCalledWith('word-b');
  });
});

const TULIP = wordCardId('flowers', 'Tulip');
const ROSE = wordCardId('flowers', 'Rose');
const LILY = wordCardId('flowers', 'Lily');
const DOG = wordCardId('pets', 'Dog');
const CAT = wordCardId('pets', 'Cat');
const RED = wordCardId('colors', 'Red');

/**
 * Column 0 holds a face-up flowers stack (Tulip, Rose) over a face-down Dog. Column 1 ends in a
 * face-up Lily, column 2 is empty, and column 3 holds a lone Red.
 */
const TABLEAU_SPEC: LevelSpec = {
  id: 'level-tableau',
  name: 'Tableau Level',
  moves: 20,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose', 'Lily'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
    { id: 'colors', name: 'Colors', words: ['Red', 'Blue'] },
  ],
  tableau: [[DOG, TULIP, ROSE], [CAT, LILY], [], [RED]],
  drawPile: [
    categoryCardId('flowers'),
    categoryCardId('pets'),
    categoryCardId('colors'),
    wordCardId('colors', 'Blue'),
  ],
  faceUp: { [TULIP]: true },
};

type GameResult = { readonly current: UseGameResult };

async function renderTableauGame() {
  const level = createLevelFromSpec(TABLEAU_SPEC);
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

async function press(result: GameResult, id: string) {
  await act(async () => {
    result.current.pressCard(cardId(id));
  });
  await waitFor(() => expect(result.current.busy).toBe(false));
}

describe('useGame tableau moves', () => {
  it('stack moves to another column', async () => {
    const { result } = await renderTableauGame();
    const before = currentState(result);

    await press(result, TULIP);
    await press(result, LILY);

    const after = currentState(result);
    expect(after.movesRemaining).toBe(before.movesRemaining - 1);
    expect(after.tableau[1]).toEqual([CAT, LILY, TULIP, ROSE]);
    expect(after.tableau[0]).toEqual([DOG]);
    expect(result.current.selectedCardId).toBeNull();
  });

  it('same column re-selects', async () => {
    const { result } = await renderTableauGame();
    const before = currentState(result);

    await press(result, TULIP);
    await press(result, ROSE);

    expect(result.current.selectedCardId).toBe(ROSE);
    expect(currentState(result).movesRemaining).toBe(before.movesRemaining);
    expect(currentState(result).tableau).toEqual(before.tableau);
  });

  it('empty column destination', async () => {
    const { result } = await renderTableauGame();
    const before = currentState(result);

    await press(result, TULIP);
    await act(async () => {
      result.current.pressColumn(2);
    });
    await waitFor(() => expect(result.current.busy).toBe(false));

    const after = currentState(result);
    expect(after.movesRemaining).toBe(before.movesRemaining - 1);
    expect(after.tableau[2]).toEqual([TULIP, ROSE]);
    expect(result.current.selectedCardId).toBeNull();
  });

  it('invalid destination costs zero moves', async () => {
    const { result } = await renderTableauGame();
    const before = currentState(result);

    await press(result, RED);
    await press(result, LILY);

    const after = currentState(result);
    expect(after.movesRemaining).toBe(before.movesRemaining);
    expect(after.tableau).toEqual(before.tableau);
    expect(result.current.feedback?.message).toBe(strings.feedback.invalidMove);
    expect(result.current.selectedCardId).toBeNull();
  });
});

describe('GameScreen tableau taps', () => {
  it('taps move a stack onto a card and into an empty column', async () => {
    const user = userEvent.setup();
    const level = createLevelFromSpec(TABLEAU_SPEC);
    const Wrapper = makeWrapper(makeServices([level]));
    await render(
      <TestSafeArea>
        <Wrapper>
          <GameScreen levelId={level.id} />
        </Wrapper>
      </TestSafeArea>,
    );
    await screen.findByText('Tableau Level');

    await user.press(screen.getByTestId(`tableau-card-${TULIP}`));
    await user.press(screen.getByTestId('tableau-column-2'));

    const emptyColumn = await screen.findByTestId('tableau-column-2');
    expect(within(emptyColumn).getByTestId(`tableau-card-${TULIP}`)).toBeTruthy();
    expect(within(emptyColumn).getByTestId(`tableau-card-${ROSE}`)).toBeTruthy();

    await user.press(screen.getByTestId(`tableau-card-${TULIP}`));
    await user.press(screen.getByTestId(`tableau-card-${LILY}`));

    const lilyColumn = await screen.findByTestId('tableau-column-1');
    expect(within(lilyColumn).getByTestId(`tableau-card-${TULIP}`)).toBeTruthy();
    expect(screen.getByText('18')).toBeTruthy();
  });
});
