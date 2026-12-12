import type { Group, Mesh } from 'three';
import type { CardPlacement } from './board-layout';
import { FLIGHT_MS, flightPose, LANDING_MS, landingScale, type Vec3 } from './motion';

/** The turn of a card lying back up, as opposed to face up (zero). */
export const FACE_DOWN = Math.PI;
/** How far a selected card rises, and how high a carried stack floats. */
export const SELECTED_LIFT = 10;
export const CARRY_HEIGHT = 46;
/** How far a carried card leans per point-per-millisecond of finger speed, and its limit. */
const TILT_PER_SPEED = 0.35;
const TILT_LIMIT = 0.45;
const FLIP_MS = 320;
/** A card this close to its resting pose counts as settled. */
const SETTLED_DISTANCE = 0.05;

export type Flight = {
  readonly from: Vec3;
  readonly fromFlip: number;
  readonly start: number;
};

export type CardEntry = {
  readonly object: Group;
  readonly words: Group;
  readonly ring: Mesh;
  placement: CardPlacement;
  visualKey: string;
  flight: Flight | null;
  landing: number | null;
  flip: { readonly start: number; readonly from: number } | null;
  carried: { readonly offset: Vec3 } | null;
  leaving: boolean;
};

/** The stack in the player's hand: where the finger is and how the stack leans. */
export type Hand = { readonly point: Vec3; readonly tilt: Vec3 };

/** How a carried stack leans when the finger moves from `before` to `after` in `elapsed` ms. */
export function tiltOf(
  before: { readonly x: number; readonly y: number },
  after: { readonly x: number; readonly y: number },
  elapsed: number,
): Vec3 {
  const ms = Math.max(1, elapsed);
  const clamp = (value: number) => Math.min(TILT_LIMIT, Math.max(-TILT_LIMIT, value));
  return {
    x: clamp(((after.y - before.y) / ms) * TILT_PER_SPEED),
    y: 0,
    z: clamp((-(after.x - before.x) / ms) * TILT_PER_SPEED),
  };
}

export const flipOf = (placement: CardPlacement) => (placement.card.faceUp ? 0 : FACE_DOWN);

export function place(entry: CardEntry, position: Vec3, flip: number): void {
  entry.object.position.set(position.x, position.y, position.z);
  entry.object.rotation.set(0, 0, flip);
}

export function startFlight(entry: CardEntry, start: number, from?: Vec3, fromFlip?: number): void {
  const { position, rotation } = entry.object;
  entry.flight = {
    from: from ?? { x: position.x, y: position.y, z: position.z },
    fromFlip: fromFlip ?? rotation.z,
    start,
  };
  entry.landing = null;
  entry.flip = null;
}

/** True when the card has nothing to animate and sits at its resting pose. */
export function isSettled(entry: CardEntry, rest: Vec3): boolean {
  if (entry.leaving || entry.flight !== null || entry.landing !== null || entry.flip !== null) {
    return false;
  }
  // A selection lift or a settling card still eases toward its resting pose.
  const at = entry.object.position;
  return Math.hypot(at.x - rest.x, at.y - rest.y, at.z - rest.z) <= SETTLED_DISTANCE;
}

/**
 * Moves a card one frame: carried, in flight, landing, flipping, or easing to its rest. `hand`
 * is where a carried card goes; `onLand` is told where a flight ended.
 */
export function advanceCard(
  entry: CardEntry,
  rest: Vec3,
  hand: Hand | null,
  now: number,
  dt: number,
  onLand: (rest: Vec3) => void,
): void {
  const restFlip = flipOf(entry.placement);
  const { object } = entry;

  if (entry.carried !== null && hand !== null) {
    const { point } = hand;
    object.position.set(
      point.x + entry.carried.offset.x,
      entry.carried.offset.y,
      point.z + entry.carried.offset.z,
    );
    object.rotation.set(hand.tilt.x, 0, restFlip + hand.tilt.z);
    object.scale.set(1.04, 1.04, 1.04);
    return;
  }

  if (entry.flight !== null) {
    if (now < entry.flight.start) {
      return;
    }
    const t = (now - entry.flight.start) / FLIGHT_MS;
    if (t < 1) {
      const pose = flightPose(entry.flight.from, rest, t);
      const turn = pose.spin / (2 * Math.PI);
      object.position.set(pose.position.x, pose.position.y, pose.position.z);
      object.rotation.set(
        0,
        0,
        entry.flight.fromFlip + (restFlip + 2 * Math.PI - entry.flight.fromFlip) * turn,
      );
      object.scale.set(1, 1, 1);
      return;
    }
    entry.landing = entry.flight.start + FLIGHT_MS;
    entry.flight = null;
    place(entry, rest, restFlip);
    onLand(rest);
  }

  if (entry.landing !== null) {
    const t = (now - entry.landing) / LANDING_MS;
    const squash = landingScale(t);
    object.scale.set(squash.spread, squash.height, squash.spread);
    place(entry, rest, restFlip);
    if (t >= 1) {
      entry.landing = null;
      object.scale.set(1, 1, 1);
    }
    return;
  }

  if (entry.flip !== null) {
    const t = Math.min(1, (now - entry.flip.start) / FLIP_MS);
    object.position.set(rest.x, rest.y + 30 * Math.sin(Math.PI * t), rest.z);
    object.rotation.set(0, 0, entry.flip.from + (restFlip - entry.flip.from) * t);
    if (t >= 1) entry.flip = null;
    return;
  }

  // Idle: ease toward the resting pose, for a selection lift or a settled card.
  const ease = Math.min(1, dt / 90);
  object.position.set(
    object.position.x + (rest.x - object.position.x) * ease,
    object.position.y + (rest.y - object.position.y) * ease,
    object.position.z + (rest.z - object.position.z) * ease,
  );
  object.rotation.set(0, 0, restFlip);
  object.scale.set(1, 1, 1);
}
