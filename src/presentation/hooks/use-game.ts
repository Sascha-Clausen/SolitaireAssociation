import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import type { Difficulty } from '@/domain/generation/difficulty-config';
import type { LevelDefinition } from '@/domain/models/level-definition';
import type { GameState } from '@/domain/models/game-state';
import { canSendBack } from '@/domain/rules/stuck';
import type { CardId } from '@/domain/value-objects/card-id';
import type { CategoryCelebrationViewModel } from '../components/category-celebration';
import type { FeedbackViewModel } from '../components/feedback-banner';
import type { KeyFlight } from '../components/key-flight-layer';
import { silentIntent } from '../game-feedback';
import {
  selectGameViewModel,
  type GameViewModel,
  type SlotCompletion,
  type ColumnPulse,
  type SlotPulse,
} from '../selectors/game-view-model';
import { errorText } from '../i18n/error-text';
import { useStrings } from '../i18n/strings-context';
import { useGameCues } from './use-game-cues';
import { useGameInteraction, useSelectionState, type DropResult } from './use-game-interaction';
import { useGameSession } from './use-game-session';
import { useResetOnChange } from './use-reset-on-change';
import { useSendBackPick } from './use-send-back-pick';
import { useSound } from './use-sound';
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
  /** The level after this one in the level index, or `null` on the last level. */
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
  /** Resolves with true once the level is reinitialized. */
  readonly restart: () => Promise<boolean>;
  /** True for a generated game, which can be followed by a new level at its difficulty. */
  readonly canCreateNewLevel: boolean;
  readonly newLevelError: string | null;
  /**
   * Takes the busy guard for a New level and returns its difficulty, or `null` when there is none
   * to make. While it is held the old game accepts no action and saves nothing.
   */
  readonly beginNewLevel: () => Difficulty | null;
  /** Gives the guard back after a New level that was cancelled or failed, keeping the failure. */
  readonly endNewLevel: (cause?: unknown) => void;
  readonly clearNewLevelError: () => void;
};

/**
 * Loads one level through `GameSession` and projects it into a view model. It composes the
 * session (`useGameSession`), taps and drags (`useGameInteraction`) and the transient cues
 * (`useGameCues`), and adds the game-level commands: draw, recycle, undo, restart, New level.
 */
export function useGame(levelId: string | null): UseGameResult {
  const strings = useStrings();
  const playSound = useSound();
  const cues = useGameCues();
  const selectionState = useSelectionState();
  const { selection, setSelection, resetSelectionState, clearSelectionRef } = selectionState;
  const sendBack = useSendBackPick();
  const { setPicking, cancelPick, resetPickState, clearPickingRef } = sendBack;
  // The failure itself is kept, so its text follows the player's language (`errorText`).
  const [newLevelFailure, setNewLevelError] = useState<{ readonly cause: unknown } | null>(null);

  const { reset: resetCues, begin: beginCues, applyResult } = cues;
  const clearSelection = useCallback(() => setSelection(null), [setSelection]);

  const session = useGameSession(levelId, {
    onBegin: beginCues,
    onResult: applyResult,
    onSettled: clearSelection,
  });

  useResetOnChange(session.sessionKey, () => {
    resetSelectionState();
    resetPickState();
    resetCues();
    setNewLevelError(null);
  });

  // A layout effect, so the ref is clear before any event can reach the new session.
  useLayoutEffect(() => {
    clearSelectionRef();
    clearPickingRef();
  }, [session.sessionKey, clearSelectionRef, clearPickingRef]);

  const { sessionRef, isBusy, runOperation, runAction, setBusy, loaded, isCurrentLevel } = session;
  const { clearCelebration, showFeedback } = cues;
  const interaction = useGameInteraction(
    session,
    selectionState,
    playSound,
    showFeedback,
    strings.feedback.lockNeedsKeys,
    sendBack,
  );
  const difficulty = loaded?.difficulty ?? null;

  // While Send back is picking, a tap on the draw pile only ends the pick.
  const draw = useCallback(() => {
    if (!cancelPick()) {
      void runAction({ type: 'DRAW_CARD' });
    }
  }, [runAction, cancelPick]);
  const recycle = useCallback(() => {
    if (!cancelPick()) {
      void runAction({ type: 'RECYCLE_WASTE' });
    }
  }, [runAction, cancelPick]);
  const toggleSendBack = useCallback(() => {
    const current = sessionRef.current;
    if (!current || isBusy() || cancelPick()) {
      return;
    }
    if (canSendBack(current.getState())) {
      clearSelection();
      setPicking(true);
    }
  }, [sessionRef, isBusy, cancelPick, clearSelection, setPicking]);
  const grantMoves = useCallback(() => {
    cancelPick();
    void runOperation((current) => current.grantAdditionalMoves(5), silentIntent('grant'));
  }, [runOperation, cancelPick]);

  const undo = useCallback(() => {
    const current = sessionRef.current;
    if (!current || isBusy() || !current.canUndo()) {
      return;
    }
    cancelPick();
    clearCelebration();
    void runOperation((s) => s.undo(), silentIntent('undo')).then((result) => {
      if (result !== null && sessionRef.current === current) {
        showFeedback(strings.feedback.moveUndone);
      }
    });
  }, [sessionRef, isBusy, runOperation, clearCelebration, showFeedback, strings, cancelPick]);

  const restart = useCallback(async () => {
    cancelPick();
    clearCelebration();
    setNewLevelError(null);
    const result = await runOperation((s) => s.restart(), {
      ...silentIntent('restart'),
      newDeal: true,
    });
    return result !== null;
  }, [runOperation, clearCelebration, cancelPick]);

  // Shares the busy guard, so the old game accepts no action and saves nothing meanwhile. After
  // a success it is never released: the save then holds the new level.
  const beginNewLevel = useCallback((): Difficulty | null => {
    if (!sessionRef.current || difficulty === null || isBusy()) {
      return null;
    }
    cancelPick();
    setBusy(true);
    setNewLevelError(null);
    return difficulty;
  }, [sessionRef, isBusy, setBusy, difficulty, cancelPick]);

  const endNewLevel = useCallback(
    (cause?: unknown) => {
      setBusy(false);
      if (cause !== undefined) {
        setNewLevelError({ cause });
      }
    },
    [setBusy],
  );

  const level = isCurrentLevel ? (loaded?.level ?? null) : null;
  const state = isCurrentLevel ? (loaded?.state ?? null) : null;
  const { pulse, completing, columnPulse } = cues;
  const newLevelError = useMemo(
    () => (newLevelFailure === null ? null : errorText(newLevelFailure.cause, strings)),
    [newLevelFailure, strings],
  );

  const viewModel = useMemo(
    () =>
      level !== null && state !== null
        ? selectGameViewModel(state, level, {
            selection,
            pulse,
            completing,
            columnPulse,
            sendBackPicking: sendBack.picking,
            strings,
          })
        : null,
    [level, state, selection, pulse, completing, columnPulse, sendBack.picking, strings],
  );

  // A pick never outlives the stuck state it was started in.
  const sendBackPicking = sendBack.picking && (viewModel?.canSendBack ?? false);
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
    phase: session.error !== null ? 'error' : isCurrentLevel ? 'ready' : 'loading',
    level,
    state,
    viewModel,
    error: session.error,
    selectedCardId: selection?.cardId ?? null,
    feedback: cues.feedback,
    hint,
    sendBackPicking,
    toggleSendBack,
    celebration: cues.celebration,
    pulse,
    completing,
    onCompletionDone: cues.onCompletionDone,
    columnPulse,
    keyFlights: cues.keyFlights,
    onKeyFlightDone: cues.onKeyFlightDone,
    dealKey: cues.dealKey,
    busy: session.busy,
    draw,
    recycle,
    grantMoves,
    canUndo: session.canUndo,
    undo,
    ...interaction,
    reload: session.reload,
    restart,
    canCreateNewLevel: isCurrentLevel && difficulty !== null,
    newLevelError,
    beginNewLevel,
    endNewLevel,
    clearNewLevelError: () => setNewLevelError(null),
  };
}
