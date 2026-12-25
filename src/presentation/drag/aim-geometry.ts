import type { Point } from './drop-zones';
import type { AimReport } from './throw-aim';

/** How a release was aimed, as the Throw lab names it (`docs/game-rules.md` §12.4). */
export type ReleaseKind = 'throw' | 'nearMiss' | 'underFinger' | 'none';

export function releaseKind({ aim, fast }: AimReport): ReleaseKind {
  if (aim.destination === null) return 'none';
  if (!aim.redirected) return 'underFinger';
  return fast ? 'throw' : 'nearMiss';
}

/** The arrow is this long per point per second of speed, between the two limits. */
const ARROW_PER_SPEED = 0.1;
const MIN_ARROW = 24;
const MAX_ARROW = 220;
const HEAD_LENGTH = 14;
const HEAD_ANGLE = (150 * Math.PI) / 180;
const CONE_LENGTH = 260;

const pointAt = (from: Point, angle: number, length: number): Point => ({
  x: from.x + Math.cos(angle) * length,
  y: from.y + Math.sin(angle) * length,
});

export type Arrow = {
  readonly from: Point;
  readonly to: Point;
  /** The two ends of the head's strokes, which start at `to`. */
  readonly head: readonly [Point, Point];
};

/** The velocity of a release, or `null` for a finger that stood still. */
export function arrowOf(from: Point, velocity: Point): Arrow | null {
  const speed = Math.hypot(velocity.x, velocity.y);
  if (speed === 0) return null;
  const heading = Math.atan2(velocity.y, velocity.x);
  const length = Math.min(MAX_ARROW, Math.max(MIN_ARROW, speed * ARROW_PER_SPEED));
  const to = pointAt(from, heading, length);
  return {
    from,
    to,
    head: [
      pointAt(to, heading + HEAD_ANGLE, HEAD_LENGTH),
      pointAt(to, heading - HEAD_ANGLE, HEAD_LENGTH),
    ],
  };
}

/** The aim cone of a throw as an SVG path: a wedge of `degrees` to each side of the flick. */
export function conePath(apex: Point, velocity: Point, degrees: number): string {
  const heading = Math.atan2(velocity.y, velocity.x);
  const half = (degrees * Math.PI) / 180;
  const start = pointAt(apex, heading - half, CONE_LENGTH);
  const end = pointAt(apex, heading + half, CONE_LENGTH);
  const at = ({ x, y }: Point) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  return `M ${at(apex)} L ${at(start)} A ${CONE_LENGTH} ${CONE_LENGTH} 0 0 1 ${at(end)} Z`;
}
