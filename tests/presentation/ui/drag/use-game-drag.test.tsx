import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { GameSession } from '@/application/game-session';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import type { LevelDefinition } from '@/domain/models/level-definition';
import type { CardId } from '@/domain/value-objects/card-id';
import type { Destination } from '@/presentation/models/destination';
import { useGame, type DropResult } from '@/presentation/hooks/use-game';
import { RECYCLE_SPEC, createLevelFromSpec } from '@tests/support/fixtures/engine';
import { TEST_CARD_IDS, createValidLevel } from '@tests/support/fixtures/levels';
import type { InMemoryGameRepository } from '@tests/support/fakes/in-memory-repositories';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

const SLOT_0: Destination = { kind: 'foundation', slotIndex: 0 };

/** Records every dispatched action; optionally holds dispatches until released. */
function createDispatchSpy() {
  const dispatched: GameAction[] = [];
  const pending: (() => void)[] = [];
  const gate = { hold: false };

  const wrapSession = (session: GameSession): GameSession => ({
    ...session,
    dispatch: (action) => {
      dispatched.push(action);
      if (!gate.hold) {
        return session.dispatch(action);
      }
      return new Promise((resolve, reject) => {
        pending.push(() => {
          session.dispatch(action).then(resolve, reject);
        });
      });
    },
  });

  const releaseAll = () => {
    while (pending.length > 0) {
      pending.shift()?.();
    }
  };

  return { dispatched, gate, wrapSession, releaseAll };
}

async function renderGame(
  level: LevelDefinition = createValidLevel(),
  wrapSession?: (session: GameSession) => GameSession,
) {
  const services = makeServices([level], null, wrapSession);
  const rendered = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(rendered.result.current.phase).toBe('ready'));
  return { ...rendered, games: services.games as InMemoryGameRepository };
}

type Hook = Awaited<ReturnType<typeof renderGame>>['result'];

function currentState(result: Hook): GameState {
  const state = result.current.state;
  if (state === null) {
    throw new Error('Expected a loaded game state.');
  }
  return state;
}

async function begin(result: Hook, cardId: CardId): Promise<readonly CardId[] | null> {
  let stack: readonly CardId[] | null = null;
  await act(async () => {
    stack = result.current.beginDrag(cardId);
  });
  return stack;
}

async function drop(result: Hook, destination: Destination | null): Promise<DropResult> {
  let outcome: DropResult | undefined;
  await act(async () => {
    outcome = await result.current.dropCard(destination);
  });
  await waitFor(() => expect(result.current.busy).toBe(false));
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
        result.current.viewModel?.tableauColumns.flatMap((column) => column.cards) ?? [];
      const draggable = cards.find((card) => card.draggable);
      if (draggable === undefined) {
        throw new Error('Fixture has no draggable tableau card.');
      }

      const stack = await begin(result, draggable.id);

      expect(stack).toEqual(draggable.dragStackCardIds);
      expect(result.current.selectedCardId).toBe(draggable.id);
    });

    it('refuses a face-down card', async () => {
      const { result } = await renderGame();

      expect(await begin(result, TEST_CARD_IDS.categoryFlowers)).toBeNull();
      expect(result.current.selectedCardId).toBeNull();
    });

    it('refuses a buried waste card', async () => {
      const { result } = await renderGame();
      await act(async () => {
        result.current.draw();
      });
      await waitFor(() => expect(result.current.busy).toBe(false));
      await act(async () => {
        result.current.draw();
      });
      await waitFor(() => expect(result.current.busy).toBe(false));
      const [buried] = currentState(result).wastePile;

      expect(await begin(result, buried)).toBeNull();
      expect(result.current.selectedCardId).toBeNull();
    });

    it('replaces an existing tap selection', async () => {
      const { result } = await renderGame();
      await act(async () => {
        result.current.pressCard(TEST_CARD_IDS.tulip);
      });
      expect(result.current.selectedCardId).toBe(TEST_CARD_IDS.tulip);

      const stack = await begin(result, TEST_CARD_IDS.categoryPets);

      expect(stack).toEqual([TEST_CARD_IDS.categoryPets]);
      expect(result.current.selectedCardId).toBe(TEST_CARD_IDS.categoryPets);
    });

    it('refuses when the game is out of moves', async () => {
      const level = createLevelFromSpec({ ...RECYCLE_SPEC, id: 'level-one-move', moves: 1 });
      const { result } = await renderGame(level);
      await act(async () => {
        result.current.draw();
      });
      await waitFor(() => expect(result.current.busy).toBe(false));
      const state = currentState(result);
      expect(state.status).toBe('OUT_OF_MOVES');
      const faceUp = state.tableau.flat().find((id) => state.cards[id].faceUp);
      if (faceUp === undefined) {
        throw new Error('Fixture has no face-up tableau card.');
      }

      expect(await begin(result, faceUp)).toBeNull();
      expect(result.current.selectedCardId).toBeNull();
    });

    it('refuses while an action is in flight', async () => {
      const spy = createDispatchSpy();
      const { result } = await renderGame(createValidLevel(), spy.wrapSession);
      spy.gate.hold = true;
      await act(async () => {
        result.current.draw();
      });

      expect(await begin(result, TEST_CARD_IDS.categoryPets)).toBeNull();
      expect(result.current.selectedCardId).toBeNull();

      await act(async () => {
        spy.releaseAll();
      });
      await waitFor(() => expect(result.current.busy).toBe(false));
    });
  });

  describe('dropCard', () => {
    it('moved: a legal drop applies the action, costs one move and autosaves', async () => {
      const { result, games } = await renderGame();
      const before = currentState(result).movesRemaining;
      const saves = games.saveCount;

      const outcome = await drag(result, TEST_CARD_IDS.categoryPets, SLOT_0);

      expect(outcome).toBe('moved');
      expect(currentState(result).movesRemaining).toBe(before - 1);
      expect(games.saveCount).toBeGreaterThan(saves);
      expect(result.current.selectedCardId).toBeNull();
    });

    it('incorrect: a wrong word costs one move, stays in place and autosaves', async () => {
      const { result, games } = await renderGame();
      expect(await drag(result, TEST_CARD_IDS.categoryPets, SLOT_0)).toBe('moved');
      const before = currentState(result).movesRemaining;
      const saves = games.saveCount;

      const outcome = await drag(result, TEST_CARD_IDS.tulip, SLOT_0);

      const state = currentState(result);
      expect(outcome).toBe('incorrect');
      expect(state.movesRemaining).toBe(before - 1);
      expect(state.tableau.flat()).toContain(TEST_CARD_IDS.tulip);
      expect(games.saveCount).toBeGreaterThan(saves);
      expect(result.current.selectedCardId).toBeNull();
    });

    it('rejected: an illegal drop costs nothing and does not autosave', async () => {
      const { result, games } = await renderGame();
      const before = currentState(result).movesRemaining;
      const saves = games.saveCount;

      const outcome = await drag(result, TEST_CARD_IDS.tulip, SLOT_0);

      expect(outcome).toBe('rejected');
      expect(currentState(result).movesRemaining).toBe(before);
      expect(games.saveCount).toBe(saves);
      expect(result.current.selectedCardId).toBeNull();
    });

    it('cancelled: a null destination clears the selection without dispatching', async () => {
      const spy = createDispatchSpy();
      const { result, games } = await renderGame(createValidLevel(), spy.wrapSession);
      const before = currentState(result).movesRemaining;
      const saves = games.saveCount;

      const outcome = await drag(result, TEST_CARD_IDS.tulip, null);

      expect(outcome).toBe('cancelled');
      expect(spy.dispatched).toHaveLength(0);
      expect(currentState(result).movesRemaining).toBe(before);
      expect(games.saveCount).toBe(saves);
      expect(result.current.selectedCardId).toBeNull();
    });

    it('cancelled: dropping on the source column dispatches nothing', async () => {
      const spy = createDispatchSpy();
      const { result } = await renderGame(createValidLevel(), spy.wrapSession);

      const outcome = await drag(result, TEST_CARD_IDS.tulip, { kind: 'tableau', columnIndex: 0 });

      expect(outcome).toBe('cancelled');
      expect(spy.dispatched).toHaveLength(0);
      expect(result.current.selectedCardId).toBeNull();
    });

    it('cancelled: a drop while another action is in flight dispatches nothing', async () => {
      const spy = createDispatchSpy();
      const { result } = await renderGame(createValidLevel(), spy.wrapSession);
      expect(await begin(result, TEST_CARD_IDS.categoryPets)).not.toBeNull();
      spy.gate.hold = true;
      await act(async () => {
        result.current.draw();
      });

      let outcome: DropResult | undefined;
      await act(async () => {
        outcome = await result.current.dropCard(SLOT_0);
      });

      expect(outcome).toBe('cancelled');
      expect(spy.dispatched).toHaveLength(1);
      expect(spy.dispatched[0]?.type).toBe('DRAW_CARD');
      expect(result.current.selectedCardId).toBeNull();

      await act(async () => {
        spy.releaseAll();
      });
      await waitFor(() => expect(result.current.busy).toBe(false));
    });
  });

  describe('cancelDrag', () => {
    it('clears the selection without dispatching', async () => {
      const spy = createDispatchSpy();
      const { result } = await renderGame(createValidLevel(), spy.wrapSession);
      expect(await begin(result, TEST_CARD_IDS.tulip)).not.toBeNull();
      expect(result.current.selectedCardId).toBe(TEST_CARD_IDS.tulip);

      await act(async () => {
        result.current.cancelDrag();
      });

      expect(result.current.selectedCardId).toBeNull();
      expect(spy.dispatched).toHaveLength(0);
    });
  });
});
