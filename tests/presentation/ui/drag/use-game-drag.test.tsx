import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { GameSession } from '@/application/game-session';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import type { CardId } from '@/domain/value-objects/card-id';
import type { Destination } from '@/presentation/models/destination';
import { useGame, type DropResult } from '@/presentation/hooks/use-game';
import { RECYCLE_SPEC, cardId, createLevelFromSpec } from '@tests/support/fixtures/engine';
import { COLORS, STUCK_SPEC, TULIP } from '@tests/support/fixtures/stuck';
import { TEST_CARD_IDS, createValidLevel } from '@tests/support/fixtures/levels';
import { createDispatchSpy, makeServices, makeWrapper } from '@tests/support/ui/test-services';

const SLOT_0: Destination = { kind: 'foundation', slotIndex: 0 };

async function renderGame(
  level: LevelDefinition = createValidLevel(),
  wrapSession?: (session: GameSession) => GameSession,
) {
  const services = makeServices([level], null, wrapSession);
  const rendered = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(rendered.result.current.board.phase).toBe('ready'));
  return { ...rendered, games: services.stored.game };
}

type Hook = Awaited<ReturnType<typeof renderGame>>['result'];

function currentState(result: Hook): GameState {
  const state = result.current.board.state;
  if (state === null) {
    throw new Error('Expected a loaded game state.');
  }
  return state;
}

async function begin(result: Hook, cardId: CardId): Promise<readonly CardId[] | null> {
  let stack: readonly CardId[] | null = null;
  await act(async () => {
    stack = result.current.commands.beginDrag(cardId);
  });
  return stack;
}

async function drop(result: Hook, destination: Destination | null): Promise<DropResult> {
  let outcome: DropResult | undefined;
  await act(async () => {
    outcome = await result.current.commands.dropCard(destination);
  });
  await waitFor(() => expect(result.current.newLevel.pending).toBe(false));
  if (outcome === undefined) {
    throw new Error('dropCard did not resolve.');
  }
  return outcome;
}

/** Drags a card and drops it on the destination. */
async function drag(result: Hook, cardId: CardId, destination: Destination | null) {
  expect(await begin(result, cardId)).not.toBeNull();
  return drop(result, destination);
}

describe('useGame drag', () => {
  describe('beginDrag', () => {
    it('returns the dragged stack and selects the card', async () => {
      const { result } = await renderGame();

      const cards =
        result.current.board.viewModel?.tableauColumns.flatMap((column) => column.cards) ?? [];
      const draggable = cards.find((card) => card.draggable);
      if (draggable === undefined) {
        throw new Error('Fixture has no draggable tableau card.');
      }

      const stack = await begin(result, draggable.id);

      expect(stack).toEqual(draggable.dragStackCardIds);
      expect(result.current.board.selectedCardId).toBe(draggable.id);
    });

    it('refuses a face-down card', async () => {
      const { result } = await renderGame();

      expect(await begin(result, TEST_CARD_IDS.categoryFlowers)).toBeNull();
      expect(result.current.board.selectedCardId).toBeNull();
    });

    it('refuses a buried waste card', async () => {
      const { result } = await renderGame();
      await act(async () => {
        result.current.commands.draw();
      });
      await waitFor(() => expect(result.current.newLevel.pending).toBe(false));
      await act(async () => {
        result.current.commands.draw();
      });
      await waitFor(() => expect(result.current.newLevel.pending).toBe(false));
      const [buried] = currentState(result).wastePile;

      expect(await begin(result, buried)).toBeNull();
      expect(result.current.board.selectedCardId).toBeNull();
    });

    it('replaces an existing tap selection', async () => {
      const { result } = await renderGame();
      await act(async () => {
        result.current.commands.pressCard(TEST_CARD_IDS.tulip);
      });
      expect(result.current.board.selectedCardId).toBe(TEST_CARD_IDS.tulip);

      const stack = await begin(result, TEST_CARD_IDS.categoryPets);

      expect(stack).toEqual([TEST_CARD_IDS.categoryPets]);
      expect(result.current.board.selectedCardId).toBe(TEST_CARD_IDS.categoryPets);
    });

    it('ends the Send back pick and lifts nothing', async () => {
      const { result } = await renderGame(createLevelFromSpec(STUCK_SPEC));
      await drag(result, cardId(COLORS), SLOT_0);
      await act(async () => result.current.commands.toggleSendBack());
      expect(result.current.board.sendBackPicking).toBe(true);

      expect(await begin(result, cardId(TULIP))).toBeNull();

      expect(result.current.board.sendBackPicking).toBe(false);
      expect(result.current.board.selectedCardId).toBeNull();
      expect(currentState(result).movesRemaining).toBe(39);
    });

    it('refuses when the game is out of moves', async () => {
      const level = createLevelFromSpec({ ...RECYCLE_SPEC, moves: 1 });
      const { result } = await renderGame(level);
      await act(async () => {
        result.current.commands.draw();
      });
      await waitFor(() => expect(result.current.newLevel.pending).toBe(false));
      const state = currentState(result);
      expect(state.status).toBe('OUT_OF_MOVES');
      const faceUp = state.tableau.flat().find((id) => state.cards[id].faceUp);
      if (faceUp === undefined) {
        throw new Error('Fixture has no face-up tableau card.');
      }

      expect(await begin(result, faceUp)).toBeNull();
      expect(result.current.board.selectedCardId).toBeNull();
    });
  });

  describe('dropCard', () => {
    it('moved: a legal drop applies the action, costs one move and autosaves', async () => {
      const { result, games } = await renderGame();
      const before = currentState(result).movesRemaining;
      const saves = games.writeCount;

      const outcome = await drag(result, TEST_CARD_IDS.categoryPets, SLOT_0);

      expect(outcome).toBe('moved');
      expect(currentState(result).movesRemaining).toBe(before - 1);
      expect(games.writeCount).toBeGreaterThan(saves);
      expect(result.current.board.selectedCardId).toBeNull();
    });

    it('incorrect: a wrong word costs one move, stays in place and autosaves', async () => {
      const { result, games } = await renderGame();
      expect(await drag(result, TEST_CARD_IDS.categoryPets, SLOT_0)).toBe('moved');
      const before = currentState(result).movesRemaining;
      const saves = games.writeCount;

      const outcome = await drag(result, TEST_CARD_IDS.tulip, SLOT_0);

      const state = currentState(result);
      expect(outcome).toBe('incorrect');
      expect(state.movesRemaining).toBe(before - 1);
      expect(state.tableau.flat()).toContain(TEST_CARD_IDS.tulip);
      expect(games.writeCount).toBeGreaterThan(saves);
      expect(result.current.board.selectedCardId).toBeNull();
    });

    it('rejected: an illegal drop costs nothing and does not autosave', async () => {
      const { result, games } = await renderGame();
      const before = currentState(result).movesRemaining;
      const saves = games.writeCount;

      const outcome = await drag(result, TEST_CARD_IDS.tulip, SLOT_0);

      expect(outcome).toBe('rejected');
      expect(currentState(result).movesRemaining).toBe(before);
      expect(games.writeCount).toBe(saves);
      expect(result.current.board.selectedCardId).toBeNull();
    });

    it('cancelled: a null destination clears the selection without dispatching', async () => {
      const spy = createDispatchSpy();
      const { result, games } = await renderGame(createValidLevel(), spy.wrapSession);
      const before = currentState(result).movesRemaining;
      const saves = games.writeCount;

      const outcome = await drag(result, TEST_CARD_IDS.tulip, null);

      expect(outcome).toBe('cancelled');
      expect(spy.dispatched).toHaveLength(0);
      expect(currentState(result).movesRemaining).toBe(before);
      expect(games.writeCount).toBe(saves);
      expect(result.current.board.selectedCardId).toBeNull();
    });

    it('cancelled: dropping on the source column dispatches nothing', async () => {
      const spy = createDispatchSpy();
      const { result } = await renderGame(createValidLevel(), spy.wrapSession);

      const outcome = await drag(result, TEST_CARD_IDS.tulip, { kind: 'tableau', columnIndex: 0 });

      expect(outcome).toBe('cancelled');
      expect(spy.dispatched).toHaveLength(0);
      expect(result.current.board.selectedCardId).toBeNull();
    });
  });

  describe('cancelDrag', () => {
    it('clears the selection without dispatching', async () => {
      const spy = createDispatchSpy();
      const { result } = await renderGame(createValidLevel(), spy.wrapSession);
      expect(await begin(result, TEST_CARD_IDS.tulip)).not.toBeNull();
      expect(result.current.board.selectedCardId).toBe(TEST_CARD_IDS.tulip);

      await act(async () => {
        result.current.commands.cancelDrag();
      });

      expect(result.current.board.selectedCardId).toBeNull();
      expect(spy.dispatched).toHaveLength(0);
    });
  });
});
