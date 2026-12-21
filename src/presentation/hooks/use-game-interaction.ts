import { useCallback, useRef, useState } from 'react';
import type { GameSessionActionResult } from '@/application/game-session-types';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { isLocked, missingKeyCount } from '@/domain/rules/locks';
import { getMovableTableauStack } from '@/domain/rules/stack';
import type { CardId } from '@/domain/value-objects/card-id';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { haptics } from '../haptics';
import { destinationAction, type Destination } from '../models/destination';
import { locateSelection, type Selection } from '../models/selection';
import type { GameSessionHandle } from './use-game-session';

export type DropResult = 'moved' | 'incorrect' | 'rejected' | 'cancelled';

export type SelectionState = {
  readonly selection: Selection | null;
  readonly selectionRef: { readonly current: Selection | null };
  readonly setSelection: (next: Selection | null) => void;
  /** Clears React selection state during a session-key render reset without mutating refs. */
  readonly resetSelectionState: () => void;
  /** Clears the synchronous selection ref when a new session takes over. */
  readonly clearSelectionRef: () => void;
};

/** The selected card. The ref lets a handler read it at once, before React re-renders. */
export function useSelectionState(): SelectionState {
  const [selection, setSelectionState] = useState<Selection | null>(null);
  const selectionRef = useRef<Selection | null>(null);
  const setSelection = useCallback((next: Selection | null) => {
    selectionRef.current = next;
    setSelectionState(next);
  }, []);
  const resetSelectionState = useCallback(() => setSelectionState(null), []);
  const clearSelectionRef = useCallback(() => {
    selectionRef.current = null;
  }, []);
  return { selection, selectionRef, setSelection, resetSelectionState, clearSelectionRef };
}

export type GameInteraction = {
  readonly pressCard: (cardId: CardId) => void;
  readonly pressColumn: (columnIndex: number) => void;
  readonly pressFoundationSlot: (slotIndex: number) => void;
  /** Starts a drag: selects the card and returns its stack, or `null` when it cannot be dragged. */
  readonly beginDrag: (cardId: CardId) => readonly CardId[] | null;
  readonly dropCard: (destination: Destination | null) => Promise<DropResult>;
  readonly cancelDrag: () => void;
};

function columnOfCard(state: GameState, cardId: CardId): number | null {
  const index = state.tableau.findIndex((column) => column.includes(cardId));
  return index === -1 ? null : index;
}

/** The cards a drag of the located card carries, or `null` when it cannot be dragged (`docs/game-rules.md` §5.6). */
function dragStackOf(state: GameState, located: Selection): readonly CardId[] | null {
  if (located.kind === 'waste') {
    return [located.cardId];
  }
  const stack = getMovableTableauStack(state, located.columnIndex, located.cardId);
  return stack.ok ? stack.stack : null;
}

function dropResultOf(result: GameSessionActionResult | null): DropResult {
  if (result === null) {
    return 'cancelled';
  }
  if (result.rejection !== null) {
    return 'rejected';
  }
  return result.outcome?.kind === 'INCORRECT_ASSOCIATION' ? 'incorrect' : 'moved';
}

/**
 * Turns taps and drags into engine actions. Selection is presentation state; the engine decides
 * whether the action it builds is legal.
 */
export function useGameInteraction(
  { sessionRef, isBusy, runAction }: GameSessionHandle,
  { selectionRef, setSelection }: SelectionState,
  playSound: (cue: 'select' | 'thud') => void,
  showFeedback: (message: string) => void,
  lockNeedsKeys: (missing: number) => string,
): GameInteraction {
  const pressCard = useCallback(
    (cardId: CardId) => {
      const session = sessionRef.current;
      if (!session || isBusy()) {
        return;
      }

      const state = session.getState();
      // Out of moves or completed: the board is behind an overlay and nothing can be selected.
      if (state.status !== GAME_STATUS.PLAYING) {
        setSelection(null);
        return;
      }

      const card = state.cards[cardId];
      // A locked lock on top of a column answers with a hint; it costs no move and keeps the selection.
      if (card && !card.faceUp && isLocked(state, cardId)) {
        showFeedback(lockNeedsKeys(missingKeyCount(state, cardId)));
        return;
      }
      if (!card || !card.faceUp) {
        return;
      }

      const current = selectionRef.current;
      if (current === null) {
        const located = locateSelection(state, cardId);
        if (located !== null) {
          setSelection(located);
          haptics.select();
          playSound('select');
        }
        return;
      }

      if (current.cardId === cardId) {
        setSelection(null);
        return;
      }

      const targetColumn = columnOfCard(state, cardId);
      if (targetColumn === null) {
        return;
      }
      if (current.kind === 'tableau' && targetColumn === current.columnIndex) {
        setSelection({ kind: 'tableau', cardId, columnIndex: targetColumn });
        return;
      }

      const action = destinationAction(state, current, {
        kind: 'tableau',
        columnIndex: targetColumn,
      });
      if (action !== null) {
        void runAction(action);
      }
    },
    [
      sessionRef,
      isBusy,
      selectionRef,
      setSelection,
      playSound,
      runAction,
      showFeedback,
      lockNeedsKeys,
    ],
  );

  const pressColumn = useCallback(
    (columnIndex: number) => {
      const current = selectionRef.current;
      const session = sessionRef.current;
      if (current === null || !session || isBusy()) {
        return;
      }

      if (current.kind === 'tableau' && current.columnIndex === columnIndex) {
        setSelection(null);
        return;
      }

      const action = destinationAction(session.getState(), current, {
        kind: 'tableau',
        columnIndex,
      });
      if (action !== null) {
        void runAction(action);
      }
    },
    [sessionRef, isBusy, selectionRef, setSelection, runAction],
  );

  const pressFoundationSlot = useCallback(
    (slotIndex: number) => {
      const session = sessionRef.current;
      const current = selectionRef.current;
      if (!session || current === null || isBusy()) {
        return;
      }

      const action = destinationAction(session.getState(), current, {
        kind: 'foundation',
        slotIndex,
      });
      if (action === null) {
        setSelection(null);
        return;
      }

      void runAction(action);
    },
    [sessionRef, isBusy, selectionRef, setSelection, runAction],
  );

  const beginDrag = useCallback(
    (cardId: CardId): readonly CardId[] | null => {
      const session = sessionRef.current;
      if (!session || isBusy()) {
        return null;
      }

      const state = session.getState();
      const card = state.cards[cardId];
      if (state.status !== GAME_STATUS.PLAYING || !card || !card.faceUp) {
        return null;
      }

      const located = locateSelection(state, cardId);
      const stack = located === null ? null : dragStackOf(state, located);
      if (located === null || stack === null) {
        return null;
      }
      setSelection(located);
      haptics.select();
      playSound('select');
      return stack;
    },
    [sessionRef, isBusy, setSelection, playSound],
  );

  const dropCard = useCallback(
    async (destination: Destination | null): Promise<DropResult> => {
      const session = sessionRef.current;
      const current = selectionRef.current;
      const action: GameAction | null =
        session && current !== null && destination !== null
          ? destinationAction(session.getState(), current, destination)
          : null;
      if (action === null) {
        if (session && current !== null && !isBusy()) {
          haptics.warning();
          playSound('thud');
        }
        setSelection(null);
        return 'cancelled';
      }

      const result = await runAction(action);
      if (result === null) {
        setSelection(null);
      }
      return dropResultOf(result);
    },
    [sessionRef, isBusy, selectionRef, setSelection, playSound, runAction],
  );

  const cancelDrag = useCallback(() => setSelection(null), [setSelection]);

  return { pressCard, pressColumn, pressFoundationSlot, beginDrag, dropCard, cancelDrag };
}
