import { useCallback, useMemo } from 'react';
import type { LevelDefinition } from '@/domain/models/level-definition';
import type { GameState } from '@/domain/models/game-state';
import type { CardId } from '@/domain/value-objects/card-id';
import type { CategoryCelebrationViewModel } from '../components/category-celebration';
import type { FeedbackViewModel } from '../components/feedback-banner';
import type { KeyFlight } from '../components/key-flight-layer';
import {
  selectGameViewModel,
  type GameViewModel,
  type SlotCompletion,
  type ColumnPulse,
  type SlotPulse,
} from '../selectors/game-view-model';
import { useStrings } from '../i18n/strings-context';
import { useBoardPick } from './use-board-pick';
import { useGameButtons } from './use-game-buttons';
import { useGameCues } from './use-game-cues';
import { useGameInteraction, type DropResult } from './use-game-interaction';
import { useGameSession, useSessionKey } from './use-game-session';
import { useNewLevel } from './use-new-level';
import type { Destination } from '../models/destination';

export type { DropResult } from './use-game-interaction';

export type UseGamePhase = 'loading' | 'ready' | 'error';

export type UseGameResult = {
  readonly phase: UseGamePhase;
  readonly level: LevelDefinition | null;
  readonly state: GameState | null;
  readonly viewModel: GameViewModel | null;
  readonly error: Error | null;
  readonly selectedCardId: CardId | null;
  readonly feedback: FeedbackViewModel | null;
  /** The hint to show: the Send back pick hint, else `feedback`, else the stuck hint. */
  readonly hint: FeedbackViewModel | null;
  /** True while a tap on a slot sends its category back (`docs/game-rules.md` §12.2). */
  readonly sendBackPicking: boolean;
  /** Starts the Send back pick, or ends it. */
  readonly toggleSendBack: () => void;
  /** Set briefly when a category completes; cleared after 1.2 s. */
  readonly celebration: CategoryCelebrationViewModel | null;
  /** Set when a word joins a category that stays open; any later result clears it. */
  readonly pulse: SlotPulse | null;
  /**
   * The category that just completed, still shown in its slot while its completion animation
   * plays (`docs/game-rules.md` §8.3). Never set on a level win; the next
   * operation, a reload or a 1.5 s cap ends it.
   */
  readonly completing: SlotCompletion | null;
  /** The completion animation with this id has ended; a stale id is ignored. */
  readonly onCompletionDone: (id: number) => void;
  /** Set when cards land on a tableau column; cleared after 0.6 s or by any later result. */
  readonly columnPulse: ColumnPulse | null;
  /** The keys just collected, each flying to its lock. */
  readonly keyFlights: readonly KeyFlight[];
  /** A key flight ended or could not start. */
  readonly onKeyFlightDone: (id: number) => void;
  /** Counts restarts of the level. */
  readonly dealKey: number;
  readonly busy: boolean;
  readonly draw: () => void;
  readonly recycle: () => void;
  readonly grantMoves: () => void;
  /** True when the session has a card movement to take back (`docs/game-rules.md` §10.6). */
  readonly canUndo: boolean;
  /** Takes back the last card movement and shows "Move undone." */
  readonly undo: () => void;
  readonly pressCard: (cardId: CardId) => void;
  readonly pressColumn: (columnIndex: number) => void;
  readonly pressFoundationSlot: (slotIndex: number) => void;
  /** Starts a drag: selects the card and returns its stack, or `null` when it cannot be dragged. */
  readonly beginDrag: (cardId: CardId) => readonly CardId[] | null;
  readonly dropCard: (destination: Destination | null) => Promise<DropResult>;
  readonly cancelDrag: () => void;
  readonly reload: () => void;
  readonly restart: () => void;
  /** True for a generated game, which can be followed by a new level at its difficulty. */
  readonly canCreateNewLevel: boolean;
  /** Stays true after success: this screen is waiting to be replaced. */
  readonly newLevelPending: boolean;
  readonly newLevelError: string | null;
  /** Generates a new level and starts its save. Resolves with its ID, or `null` when there is none to open. */
  readonly createNewLevel: () => Promise<string | null>;
  readonly clearNewLevelError: () => void;
};

/**
 * Loads one level through `GameSession` and projects it into a view model. It composes the
 * session (`useGameSession`), the pick (`useBoardPick`), taps and drags (`useGameInteraction`),
 * the other commands (`useGameButtons`), New level (`useNewLevel`) and the transient cues
 * (`useGameCues`).
 */
export function useGame(levelId: string): UseGameResult {
  const strings = useStrings();
  const { sessionKey, reload } = useSessionKey(levelId);
  const { begin, applyResult, showFeedback, clearCelebration, ...cues } = useGameCues(sessionKey);
  const boardPick = useBoardPick(sessionKey);
  const { pick, clearPick, endSendBack } = boardPick;
  const session = useGameSession(levelId, sessionKey, {
    onBegin: begin,
    onResult: applyResult,
    onSettled: clearPick,
  });
  const interaction = useGameInteraction(session, boardPick, showFeedback);
  const buttons = useGameButtons(session, boardPick, { showFeedback, clearCelebration });
  const newLevel = useNewLevel(sessionKey, session, endSendBack);

  const { clearError: clearNewLevelError } = newLevel;
  const { restart: restartLevel } = buttons;
  const restart = useCallback(() => {
    clearNewLevelError();
    restartLevel();
  }, [clearNewLevelError, restartLevel]);

  const level = session.loaded?.level ?? null;
  const state = session.loaded?.state ?? null;
  const selection = pick?.kind === 'card' ? pick.selection : null;
  const picking = pick?.kind === 'send-back';
  const { pulse, completing, columnPulse } = cues;

  const viewModel = useMemo(
    () =>
      level !== null && state !== null
        ? selectGameViewModel(state, level, {
            selection,
            pulse,
            completing,
            columnPulse,
            sendBackPicking: picking,
            strings,
          })
        : null,
    [level, state, selection, pulse, completing, columnPulse, picking, strings],
  );

  // A pick never outlives the stuck state it was started in.
  const sendBackPicking = picking && (viewModel?.canSendBack ?? false);
  // Stable objects: the banner fades a hint in again whenever it gets a new one.
  const offersSendBack = viewModel?.canSendBack ?? false;
  const stuckHint = useMemo(
    () => ({ message: offersSendBack ? strings.feedback.stuckSendBack : strings.feedback.stuck }),
    [offersSendBack, strings],
  );
  const pickHint = useMemo(() => ({ message: strings.feedback.sendBackPick }), [strings]);
  const hint = sendBackPicking
    ? pickHint
    : (cues.feedback ?? (viewModel?.isStuck ? stuckHint : null));

  return {
    phase: session.error !== null ? 'error' : session.loaded !== null ? 'ready' : 'loading',
    level,
    state,
    viewModel,
    error: session.error,
    selectedCardId: selection?.cardId ?? null,
    ...cues,
    hint,
    sendBackPicking,
    busy: newLevel.pending,
    canUndo: session.canUndo,
    ...interaction,
    ...buttons,
    restart,
    reload,
    canCreateNewLevel: newLevel.available,
    newLevelPending: newLevel.pending,
    newLevelError: newLevel.error,
    createNewLevel: newLevel.create,
    clearNewLevelError: newLevel.clearError,
  };
}
