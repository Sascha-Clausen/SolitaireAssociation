import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameSessionActionResult } from '@/application/game-session-types';
import type { GameState } from '@/domain/models/game-state';
import type { CategoryCelebrationViewModel } from '../components/category-celebration';
import type { FeedbackViewModel } from '../components/feedback-banner';
import { hapticsOf, soundCuesOf, toFeedback, type OperationIntent } from '../game-feedback';
import { haptics } from '../haptics';
import type { SlotPulse } from '../selectors/game-view-model';
import { pickCue } from '../sound/sound-cues';
import { strings } from '../strings';
import { useServices } from '../services-context';
import { useSound } from './use-sound';

const FEEDBACK_MS = 2500;
const CELEBRATION_MS = 1200;

export type GameCues = {
  readonly feedback: FeedbackViewModel | null;
  /** Set briefly when a category completes; cleared after 1.2 s. */
  readonly celebration: CategoryCelebrationViewModel | null;
  /** Set when a word joins a category that stays open; any later result clears it. */
  readonly pulse: SlotPulse | null;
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

/**
 * The transient cues of a game: the hint pill, the category celebration and the foundation pulse,
 * with the sound and haptic that go with a result.
 */
export function useGameCues(): GameCues {
  const services = useServices();
  const playSound = useSound();
  const [feedback, setFeedback] = useState<FeedbackViewModel | null>(null);
  const [celebration, setCelebration] = useState<CategoryCelebrationViewModel | null>(null);
  const celebrationIdRef = useRef(0);
  const [pulse, setPulse] = useState<SlotPulse | null>(null);
  const pulseIdRef = useRef(0);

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
      }
      setFeedback(toFeedback(result));

      if (intent.pulseSlot !== null && result.rejection === null && outcome?.kind === 'APPLIED') {
        pulseIdRef.current += 1;
        setPulse({ id: pulseIdRef.current, slotIndex: intent.pulseSlot });
      } else {
        setPulse(null);
      }

      for (const haptic of hapticsOf(result, intent.appliedCue)) {
        haptics[haptic]();
      }
    },
    [services, playSound],
  );

  const clearFeedback = useCallback(() => setFeedback(null), []);
  const showFeedback = useCallback((message: string) => setFeedback({ message }), []);
  const clearCelebration = useCallback(() => setCelebration(null), []);
  const reset = useCallback(() => {
    setFeedback(null);
    setCelebration(null);
    setPulse(null);
  }, []);

  return {
    feedback,
    celebration,
    pulse,
    clearFeedback,
    showFeedback,
    clearCelebration,
    reset,
    applyResult,
  };
}
