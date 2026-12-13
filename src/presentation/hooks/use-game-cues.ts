import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameSessionActionResult } from '@/application/game-session-types';
import type { GameState } from '@/domain/models/game-state';
import type { CategoryCelebrationViewModel } from '../components/category-celebration';
import type { FeedbackViewModel } from '../components/feedback-banner';
import { hapticsOf, soundCuesOf, toFeedback, type OperationIntent } from '../game-feedback';
import { haptics } from '../haptics';
import type { ColumnPulse, SlotCompletion, SlotPulse } from '../selectors/game-view-model';
import { pickCue } from '../sound/sound-cues';
import { strings } from '../strings';
import { useServices } from '../services-context';
import { useReducedMotion } from './use-reduced-motion';
import { useSound } from './use-sound';

const FEEDBACK_MS = 2500;
const CELEBRATION_MS = 1200;
/** The longest a completed category stays on screen if its animation never reports back. */
const COMPLETION_HOLD_MAX_MS = 1500;
/** Longer than the longest pulse, so a rebuilt board never replays an old landing. */
const COLUMN_PULSE_MS = 600;

export type GameCues = {
  readonly feedback: FeedbackViewModel | null;
  /** Set briefly when a category completes; cleared after 1.2 s. */
  readonly celebration: CategoryCelebrationViewModel | null;
  /** Set when a word joins a category that stays open; any later result clears it. */
  readonly pulse: SlotPulse | null;
  /**
   * The category that just completed, still shown in its slot while its completion animation
   * plays (`docs/game-rules.md` §8.3). Never set under Reduce Motion or on a level win; the next
   * operation, a reload or a 1.5 s cap ends it.
   */
  readonly completing: SlotCompletion | null;
  /** The completion animation with this id has ended; a stale id is ignored. */
  readonly onCompletionDone: (id: number) => void;
  /** An operation starts: drops the hint and ends a held completion. */
  readonly begin: () => void;
  /** Set when cards land on a tableau column; cleared after 0.6 s or by any later result. */
  readonly columnPulse: ColumnPulse | null;
  readonly clearFeedback: () => void;
  readonly showFeedback: (message: string) => void;
  readonly clearCelebration: () => void;
  /** Drops every cue; a new session starts clean. */
  readonly reset: () => void;
  /** Shows, plays and vibrates what one operation's result calls for. */
  readonly applyResult: (
    result: GameSessionActionResult,
    before: GameState,
    intent: OperationIntent,
  ) => void;
};

/** The cards a placement added on top of a tableau column, bottom to top. */
function landedCardIds(before: GameState, after: GameState, columnIndex: number) {
  const column = after.tableau[columnIndex] ?? [];
  const added = column.length - (before.tableau[columnIndex]?.length ?? 0);
  return added > 0 ? column.slice(-added) : [];
}

/**
 * The transient cues of a game: the hint pill, the category celebration, the foundation pulse and
 * the held completed category, with the sound and haptic that go with a result.
 */
export function useGameCues(): GameCues {
  const services = useServices();
  const playSound = useSound();
  const [feedback, setFeedback] = useState<FeedbackViewModel | null>(null);
  const [celebration, setCelebration] = useState<CategoryCelebrationViewModel | null>(null);
  const celebrationIdRef = useRef(0);
  const [pulse, setPulse] = useState<SlotPulse | null>(null);
  const pulseIdRef = useRef(0);
  const [completing, setCompleting] = useState<SlotCompletion | null>(null);
  const completingIdRef = useRef(0);
  const reduceMotion = useReducedMotion();
  const reduceMotionRef = useRef(reduceMotion);

  useEffect(() => {
    reduceMotionRef.current = reduceMotion;
  }, [reduceMotion]);
  const [columnPulse, setColumnPulse] = useState<ColumnPulse | null>(null);

  useEffect(() => {
    if (feedback === null) {
      return;
    }
    const timer = setTimeout(() => setFeedback(null), FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [feedback]);

  useEffect(() => {
    if (celebration === null) {
      return;
    }
    const timer = setTimeout(() => setCelebration(null), CELEBRATION_MS);
    return () => clearTimeout(timer);
  }, [celebration]);

  useEffect(() => {
    if (completing === null) {
      return;
    }
    const timer = setTimeout(() => setCompleting(null), COMPLETION_HOLD_MAX_MS);
    return () => clearTimeout(timer);
  }, [completing]);

  useEffect(() => {
    if (columnPulse === null) {
      return;
    }
    const timer = setTimeout(() => setColumnPulse(null), COLUMN_PULSE_MS);
    return () => clearTimeout(timer);
  }, [columnPulse]);

  const applyResult = useCallback(
    (result: GameSessionActionResult, before: GameState, intent: OperationIntent) => {
      const outcome = result.outcome;
      const cue = pickCue(
        soundCuesOf(result, before, intent.successSound, services.options.get().associationCost),
      );
      if (cue !== null) {
        playSound(cue);
      }

      if (outcome?.kind === 'CATEGORY_COMPLETED') {
        celebrationIdRef.current += 1;
        const categoryName =
          result.state.categories.find((category) => category.id === outcome.categoryId)?.name ??
          strings.game.categoryCard;
        setCelebration({ id: celebrationIdRef.current, categoryName });
        if (intent.pulseSlot !== null && !outcome.levelCompleted && !reduceMotionRef.current) {
          completingIdRef.current += 1;
          setCompleting({
            id: completingIdRef.current,
            slotIndex: intent.pulseSlot,
            categoryId: outcome.categoryId,
          });
        }
      }
      setFeedback(toFeedback(result));

      if (intent.pulseSlot !== null && result.rejection === null && outcome?.kind === 'APPLIED') {
        pulseIdRef.current += 1;
        setPulse({ id: pulseIdRef.current, slotIndex: intent.pulseSlot });
      } else {
        setPulse(null);
      }

      const landed =
        intent.pulseColumn !== null && result.rejection === null && outcome?.kind === 'APPLIED'
          ? landedCardIds(before, result.state, intent.pulseColumn)
          : [];
      if (intent.pulseColumn !== null && landed.length > 0) {
        pulseIdRef.current += 1;
        setColumnPulse({
          id: pulseIdRef.current,
          columnIndex: intent.pulseColumn,
          cardIds: landed,
        });
      } else {
        setColumnPulse(null);
      }

      for (const haptic of hapticsOf(result, intent.appliedCue)) {
        haptics[haptic]();
      }
    },
    [services, playSound],
  );

  const onCompletionDone = useCallback((id: number) => {
    setCompleting((current) => (current?.id === id ? null : current));
  }, []);
  const begin = useCallback(() => {
    setFeedback(null);
    setCompleting(null);
  }, []);
  const clearFeedback = useCallback(() => setFeedback(null), []);
  const showFeedback = useCallback((message: string) => setFeedback({ message }), []);
  const clearCelebration = useCallback(() => setCelebration(null), []);
  const reset = useCallback(() => {
    setFeedback(null);
    setCelebration(null);
    setPulse(null);
    setCompleting(null);
    setColumnPulse(null);
  }, []);

  return {
    feedback,
    celebration,
    pulse,
    completing,
    onCompletionDone,
    begin,
    columnPulse,
    clearFeedback,
    showFeedback,
    clearCelebration,
    reset,
    applyResult,
  };
}
