import {
  DEFAULT_PRESENTATION_OPTIONS,
  type PresentationOptions,
} from '@/presentation/options/presentation-options';

/** The drag tunables; the game screen takes them from the options (`docs/game-rules.md` §12.4). */
export type DragConfig = {
  readonly minDistance: number;
  readonly snapBackMs: number;
  readonly ghostScale: number;
  /** Release speed from which a drop over nothing is a throw, in points per second. */
  readonly throwSpeed: number;
  /** How far from the flick direction a throw may aim, in degrees. */
  readonly throwAngle: number;
  /** How far from a column or slot a slow drop is still forgiven, in card widths. */
  readonly nearMiss: number;
  /** How long a redirected card flies to its target. */
  readonly throwFlightMs: number;
  /** The largest tilt of the dragged card with sideways speed, in degrees. */
  readonly tiltDegrees: number;
  /** How far a thrown card turns as it leaves the finger, in degrees. */
  readonly spinDegrees: number;
  /** How far a thrown card dips as it lands, as a part of its size. */
  readonly landingBounce: number;
  /** Multiplies every duration after a release; 1 in the game. */
  readonly slowdown: number;
  /** The strip of a covered card in a dragged run, as a part of the normal strip. */
  readonly runSpacing: number;
  /** The Drag help player setting: off disables throws and near misses. */
  readonly help: boolean;
};

export function dragConfigOf(options: PresentationOptions, help = true): DragConfig {
  return {
    minDistance: options.dragMinDistance,
    snapBackMs: options.dragSnapBackMs,
    ghostScale: options.dragGhostScale,
    throwSpeed: options.dragThrowSpeed,
    throwAngle: options.dragThrowAngle,
    nearMiss: options.dragNearMiss,
    throwFlightMs: options.dragThrowFlightMs,
    tiltDegrees: options.dragTiltDegrees,
    spinDegrees: options.dragThrowSpin,
    landingBounce: options.dragLandingBounce,
    slowdown: 1,
    runSpacing: options.dragRunSpacing,
    help,
  };
}

export const DEFAULT_DRAG_CONFIG: DragConfig = dragConfigOf(DEFAULT_PRESENTATION_OPTIONS);
