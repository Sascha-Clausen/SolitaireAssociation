import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { GameState } from '@/domain/models/game-state';
import type { CardId } from '@/domain/value-objects/card-id';
import { useGame } from '@/presentation/hooks/use-game';
import { ServicesProvider } from '@/presentation/services-context';
import { createValidLevel } from '@tests/support/fixtures/levels';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

function findFaceUpTableauCard(state: GameState): CardId {
  for (const column of state.tableau) {
    for (const cardId of column) {
      if (state.cards[cardId].faceUp) {
        return cardId;
      }
    }
  }
  throw new Error('Fixture has no face-up tableau card.');
}

function findFaceDownTableauCard(state: GameState): CardId {
  for (const column of state.tableau) {
    for (const cardId of column) {
      if (!state.cards[cardId].faceUp) {
        return cardId;
      }
    }
  }
  throw new Error('Fixture has no face-down tableau card.');
}

describe('useGame selection', () => {
  const level = createValidLevel();

  async function renderGame() {
    const services = makeServices([level]);
    return renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  }

  it('drops the selection when the services are rebuilt, since a new session starts', async () => {
    let services = makeServices([level]);
    const Wrapper = ({ children }: { readonly children: ReactNode }) => (
      <ServicesProvider services={services}>{children}</ServicesProvider>
    );
    const { result, rerender } = await renderHook(() => useGame(level.id), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));
    const cardId = findFaceUpTableauCard(result.current.board.state as GameState);
    await act(async () => {
      result.current.commands.pressCard(cardId);
    });
    expect(result.current.board.selectedCardId).toBe(cardId);

    services = makeServices([level]);
    await rerender(undefined);

    expect(result.current.board.selectedCardId).toBeNull();
  });

  it('selects a face-up tableau card', async () => {
    const { result } = await renderGame();
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));

    const state = result.current.board.state;
    if (state === null) {
      throw new Error('Expected a loaded game state.');
    }
    const cardId = findFaceUpTableauCard(state);

    await act(async () => {
      result.current.commands.pressCard(cardId);
    });

    expect(result.current.board.selectedCardId).toBe(cardId);
    const cards =
      result.current.board.viewModel?.tableauColumns.flatMap((column) => column.cards) ?? [];
    expect(cards.find((card) => card.id === cardId)?.selected).toBe(true);
  });

  it('tapping the selected card deselects it', async () => {
    const { result } = await renderGame();
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));

    const state = result.current.board.state;
    if (state === null) {
      throw new Error('Expected a loaded game state.');
    }
    const cardId = findFaceUpTableauCard(state);

    await act(async () => {
      result.current.commands.pressCard(cardId);
    });
    await act(async () => {
      result.current.commands.pressCard(cardId);
    });

    expect(result.current.board.selectedCardId).toBeNull();
    const cards =
      result.current.board.viewModel?.tableauColumns.flatMap((column) => column.cards) ?? [];
    expect(cards.some((card) => card.selected)).toBe(false);
  });

  it('face-down cards cannot be selected', async () => {
    const { result } = await renderGame();
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));

    const state = result.current.board.state;
    if (state === null) {
      throw new Error('Expected a loaded game state.');
    }
    const cardId = findFaceDownTableauCard(state);

    await act(async () => {
      result.current.commands.pressCard(cardId);
    });

    expect(result.current.board.selectedCardId).toBeNull();
    const cards =
      result.current.board.viewModel?.tableauColumns.flatMap((column) => column.cards) ?? [];
    expect(cards.some((card) => card.selected)).toBe(false);
  });

  it('reload clears selection', async () => {
    const { result } = await renderGame();
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));

    const state = result.current.board.state;
    if (state === null) {
      throw new Error('Expected a loaded game state.');
    }
    const cardId = findFaceUpTableauCard(state);

    await act(async () => {
      result.current.commands.pressCard(cardId);
    });
    expect(result.current.board.selectedCardId).toBe(cardId);

    await act(async () => {
      result.current.commands.reload();
    });
    await waitFor(() => expect(result.current.board.phase).toBe('ready'));

    expect(result.current.board.selectedCardId).toBeNull();
    const cards =
      result.current.board.viewModel?.tableauColumns.flatMap((column) => column.cards) ?? [];
    expect(cards.some((card) => card.selected)).toBe(false);
  });
});
