import { useCallback } from 'react';
import type { GameSessionActionResult } from '@/application/game-session-types';
import type { GameAction } from '@/domain/models/game-action';
import type { GameState } from '@/domain/models/game-state';
import { isLocked, missingKeyCount } from '@/domain/rules/locks';
import { getMovableTableauStack } from '@/domain/rules/stack';
import type { CardId } from '@/domain/value-objects/card-id';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { haptics } from '../haptics';
import { useStrings } from '../i18n/strings-context';
import { destinationAction, type Destination } from '../models/destination';
import { locateSelection, type Selection } from '../models/selection';
import { readAppOptions } from '../options/app-options';
import { useServices } from '../services-context';
import type { BoardPick, BoardPickHandle } from './use-board-pick';
import type { GameSessionHandle } from './use-game-session';
import { useSound } from './use-sound';

export type DropResult = 'moved' | 'incorrect' | 'rejected' | 'cancelled';

export type GameInteraction = {
  readonly pressCard: (cardId: CardId) => void;
  readonly pressColumn: (columnIndex: number) => void;
  readonly pressFoundationSlot: (slotIndex: number) => void;
  /** Starts a drag: selects the card and returns its stack, or `null` when it cannot be dragged. */
  readonly beginDrag: (cardId: CardId) => readonly CardId[] | null;
  readonly dropCard: (destination: Destination | null) => Promise<DropResult>;
  readonly cancelDrag: () => void;
};

function selectionOf(pick: BoardPick | null): Selection | null {
  return pick?.kind === 'card' ? pick.selection : null;
}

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
  { getSession, runAction }: GameSessionHandle,
  { getPick, selectCard, clearPick, endSendBack }: BoardPickHandle,
  {
    showFeedback,
    refuseLock,
    endTravels,
  }: {
    readonly showFeedback: (message: string) => void;
    readonly refuseLock: (lockCardId: CardId) => void;
    readonly endTravels: () => void;
  },
): GameInteraction {
  const playSound = useSound();
  const { lockNeedsKeys } = useStrings().feedback;
  const { options } = useServices();
  const hapticStrength = useCallback(() => readAppOptions(options.get()).hapticStrength, [options]);

  const pressCard = useCallback(
    (cardId: CardId) => {
      const session = getSession();
      // While Send back is picking, a tap anywhere but a slot only ends the pick.
      if (session === null || endSendBack()) {
        return;
      }

      const state = session.getState();
      // Out of moves or completed: the board is behind an overlay and nothing can be selected.
      if (state.status !== GAME_STATUS.PLAYING) {
        clearPick();
        return;
      }

      const card = state.cards[cardId];
      // A locked lock on top of a column answers with a hint; it costs no move and keeps the selection.
      if (card && !card.faceUp && isLocked(state, cardId)) {
        showFeedback(lockNeedsKeys(missingKeyCount(state, cardId)));
        refuseLock(cardId);
        return;
      }
      if (!card || !card.faceUp) {
        return;
      }

      const current = selectionOf(getPick());
      if (current === null) {
        const located = locateSelection(state, cardId);
        if (located !== null) {
          selectCard(located);
          endTravels();
          haptics.select(hapticStrength());
          playSound('select');
        }
        return;
      }

      if (current.cardId === cardId) {
        clearPick();
        return;
      }

      const targetColumn = columnOfCard(state, cardId);
      if (targetColumn === null) {
        return;
      }
      if (current.kind === 'tableau' && targetColumn === current.columnIndex) {
        selectCard({ kind: 'tableau', cardId, columnIndex: targetColumn });
        endTravels();
        return;
      }

      const action = destinationAction(state, current, {
        kind: 'tableau',
        columnIndex: targetColumn,
      });
      if (action !== null) {
        runAction(action);
      }
    },
    [
      getSession,
      getPick,
      selectCard,
      clearPick,
      endSendBack,
      playSound,
      runAction,
      showFeedback,
      lockNeedsKeys,
      hapticStrength,
      endTravels,
      refuseLock,
    ],
  );

  const pressColumn = useCallback(
    (columnIndex: number) => {
      const session = getSession();
      if (session === null || endSendBack()) {
        return;
      }
      const current = selectionOf(getPick());
      if (current === null) {
        return;
      }

      if (current.kind === 'tableau' && current.columnIndex === columnIndex) {
        clearPick();
        return;
      }

      const action = destinationAction(session.getState(), current, {
        kind: 'tableau',
        columnIndex,
      });
      if (action !== null) {
        runAction(action);
      }
    },
    [getSession, getPick, clearPick, endSendBack, runAction],
  );

  const pressFoundationSlot = useCallback(
    (slotIndex: number) => {
      const session = getSession();
      if (session === null) {
        return;
      }

      if (endSendBack()) {
        if (session.getState().foundation[slotIndex]?.categoryCardId) {
          runAction({ type: 'SEND_BACK_CATEGORY', slotIndex });
        }
        return;
      }

      const current = selectionOf(getPick());
      if (current === null) {
        return;
      }

      const action = destinationAction(session.getState(), current, {
        kind: 'foundation',
        slotIndex,
      });
      if (action === null) {
        clearPick();
        return;
      }

      runAction(action);
    },
    [getSession, getPick, clearPick, endSendBack, runAction],
  );

  const beginDrag = useCallback(
    (cardId: CardId): readonly CardId[] | null => {
      const session = getSession();
      // Send back is tap only: a drag ends the pick and lifts nothing.
      if (session === null || endSendBack()) {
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
      selectCard(located);
      endTravels();
      haptics.select(hapticStrength());
      playSound('select');
      return stack;
    },
    [getSession, selectCard, endSendBack, playSound, hapticStrength, endTravels],
  );

  const dropCard = useCallback(
    async (destination: Destination | null): Promise<DropResult> => {
      const session = getSession();
      const current = selectionOf(getPick());
      const action: GameAction | null =
        session !== null && current !== null && destination !== null
          ? destinationAction(session.getState(), current, destination)
          : null;
      if (action === null) {
        if (session !== null && current !== null) {
          haptics.warning(hapticStrength());
          playSound('thud');
        }
        clearPick();
        return 'cancelled';
      }

      const result = runAction(action, 'drag');
      if (result === null) {
        clearPick();
      }
      return dropResultOf(result);
    },
    [getSession, getPick, clearPick, playSound, runAction, hapticStrength],
  );

  return {
    pressCard,
    pressColumn,
    pressFoundationSlot,
    beginDrag,
    dropCard,
    cancelDrag: clearPick,
  };
}
