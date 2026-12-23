import { act, render, renderHook, screen, userEvent, waitFor } from '@testing-library/react-native';
import type { GameState } from '@/domain/models/game-state';
import { WastePile } from '@/presentation/components/waste-pile';
import type { WastePileViewModel } from '@/presentation/selectors/game-view-model';
import { useGame, type UseGameResult } from '@/presentation/hooks/use-game';
import { en as strings } from '@/presentation/i18n/strings-en';
import {
  cardId,
  categoryCardId,
  createLevelFromSpec,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

const TULIP = wordCardId('flowers', 'Tulip');
const ROSE = wordCardId('flowers', 'Rose');
const RED = wordCardId('colors', 'Red');
const BLUE = wordCardId('colors', 'Blue');
const DOG = wordCardId('pets', 'Dog');
const CAT = wordCardId('pets', 'Cat');

/**
 * The first draw puts Rose (flowers) on the waste. Column 0 ends in Tulip (flowers), column 1 is
 * empty, and column 2 ends in Red (colors).
 */
const PILES_SPEC: LevelSpec = {
  name: 'Piles Level',
  moves: 20,
  foundationSlots: 2,
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] },
    { id: 'colors', name: 'Colors', words: ['Red', 'Blue'] },
    { id: 'pets', name: 'Pets', words: ['Dog', 'Cat'] },
  ],
  tableau: [[TULIP], [], [CAT, RED], [DOG]],
  drawPile: [
    categoryCardId('flowers'),
    categoryCardId('colors'),
    categoryCardId('pets'),
    BLUE,
    ROSE,
  ],
};

type GameResult = { readonly current: UseGameResult };

async function renderPilesGame() {
  const level = createLevelFromSpec(PILES_SPEC);
  const services = makeServices([level]);
  const rendered = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(rendered.result.current.board.phase).toBe('ready'));
  return rendered;
}

function currentState(result: GameResult): GameState {
  const state = result.current.board.state;
  if (state === null) {
    throw new Error('Expected a loaded game state.');
  }
  return state;
}

async function settle(result: GameResult, run: () => void) {
  await act(async () => {
    run();
  });
  await waitFor(() => expect(result.current.newLevel.pending).toBe(false));
}

async function drawRose(result: GameResult) {
  await settle(result, () => result.current.commands.draw());
  expect(currentState(result).wastePile).toEqual([ROSE]);
}

describe('useGame waste moves', () => {
  it('selecting the waste top', async () => {
    const { result } = await renderPilesGame();
    await drawRose(result);

    await settle(result, () => result.current.commands.pressCard(cardId(ROSE)));

    expect(result.current.board.selectedCardId).toBe(ROSE);
  });

  it('waste to a matching column', async () => {
    const { result } = await renderPilesGame();
    await drawRose(result);
    const before = currentState(result);

    await settle(result, () => result.current.commands.pressCard(cardId(ROSE)));
    await settle(result, () => result.current.commands.pressCard(cardId(TULIP)));

    const after = currentState(result);
    expect(after.wastePile).toHaveLength(before.wastePile.length - 1);
    expect(after.tableau[0]).toEqual([TULIP, ROSE]);
    expect(after.movesRemaining).toBe(before.movesRemaining - 1);
    expect(result.current.board.selectedCardId).toBeNull();
  });

  it('waste to an empty column', async () => {
    const { result } = await renderPilesGame();
    await drawRose(result);
    const before = currentState(result);

    await settle(result, () => result.current.commands.pressCard(cardId(ROSE)));
    await settle(result, () => result.current.commands.pressColumn(1));

    const after = currentState(result);
    expect(after.wastePile).toEqual([]);
    expect(after.tableau[1]).toEqual([ROSE]);
    expect(after.movesRemaining).toBe(before.movesRemaining - 1);
    expect(result.current.board.selectedCardId).toBeNull();
  });

  it('invalid destination costs zero moves', async () => {
    const { result } = await renderPilesGame();
    await drawRose(result);
    const before = currentState(result);

    await settle(result, () => result.current.commands.pressCard(cardId(ROSE)));
    await settle(result, () => result.current.commands.pressColumn(2));

    const after = currentState(result);
    expect(after.movesRemaining).toBe(before.movesRemaining);
    expect(after.wastePile).toEqual([ROSE]);
    expect(after.tableau).toEqual(before.tableau);
    expect(result.current.cues.feedback?.message).toBe(strings.feedback.invalidMove);
    expect(result.current.board.selectedCardId).toBeNull();
  });
});

describe('waste pile view', () => {
  it('older waste cards are inert', async () => {
    const onCardPress = jest.fn();
    const wastePile: WastePileViewModel = {
      cards: [
        {
          id: cardId(BLUE),
          kind: 'word',
          label: 'Blue',
          faceUp: true,
          selected: false,
          draggable: false,
          dragStackCardIds: [],
          isTop: false,
        },
        {
          id: cardId(ROSE),
          kind: 'word',
          label: 'Rose',
          faceUp: true,
          selected: false,
          draggable: false,
          dragStackCardIds: [],
          isTop: true,
        },
      ],
      isEmpty: false,
      topCardId: cardId(ROSE),
    };
    await render(
      <WastePile wastePile={wastePile} cardWidth={60} cardHeight={84} onCardPress={onCardPress} />,
    );

    await userEvent.press(screen.getByTestId(`waste-card-${BLUE}`));
    expect(onCardPress).not.toHaveBeenCalled();

    await userEvent.press(screen.getByTestId(`waste-card-${ROSE}`));
    expect(onCardPress).toHaveBeenCalledWith(ROSE);
  });
});
