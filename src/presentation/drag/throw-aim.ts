import type { Destination } from '@/presentation/models/destination';
import { findDropTarget, type DropZone, type Point, type Rect } from './drop-zones';

/** The aim tunables (`docs/game-rules.md` §5.6); the game screen takes them from the options. */
export type AimOptions = {
  /** Release speed above which a drop over nothing is a throw, in points per second. */
  readonly minSpeed: number;
  /** How far from the flick direction a throw may aim, in degrees. */
  readonly coneDegrees: number;
  /** How far a slow drop may be from a column or slot and still land there, in points. */
  readonly nearRadius: number;
  /** The Drag help player setting; off lands a card only on the pile under the finger. */
  readonly help: boolean;
};

export type Aim = {
  /** Where the card lands, or `null` to snap back. */
  readonly destination: Destination | null;
  /** True when the card was sent somewhere other than under the finger. */
  readonly redirected: boolean;
};

const sameDestination = (a: Destination | null, b: Destination | null): boolean =>
  a !== null &&
  b !== null &&
  a.kind === b.kind &&
  (a.kind === 'tableau'
    ? a.columnIndex === (b as typeof a).columnIndex
    : a.slotIndex === (b as typeof a).slotIndex);

const distanceToRect = (point: Point, rect: Rect): number => {
  const dx = Math.max(rect.x - point.x, 0, point.x - (rect.x + rect.width));
  const dy = Math.max(rect.y - point.y, 0, point.y - (rect.y + rect.height));
  return Math.hypot(dx, dy);
};

/** The smallest angle between the flick and any direction towards the rectangle, in radians. */
const angleToRect = (point: Point, velocity: Point, rect: Rect): number => {
  const heading = Math.atan2(velocity.y, velocity.x);
  const corners = [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.width, y: rect.y },
    { x: rect.x, y: rect.y + rect.height },
    { x: rect.x + rect.width, y: rect.y + rect.height },
  ];
  const angles = corners.map((corner) => {
    let delta = Math.atan2(corner.y - point.y, corner.x - point.x) - heading;
    while (delta > Math.PI) delta -= 2 * Math.PI;
    while (delta < -Math.PI) delta += 2 * Math.PI;
    return delta;
  });
  const lowest = Math.min(...angles);
  const highest = Math.max(...angles);
  if (lowest <= 0 && highest >= 0 && highest - lowest < Math.PI) return 0;
  return Math.min(Math.abs(lowest), Math.abs(highest));
};

/** Legal tableau columns and every foundation slot: foundation aim never reveals legality. */
const candidatesOf = (zones: readonly DropZone[], source: Destination | null) =>
  zones.filter(
    (zone) =>
      !sameDestination(zone.destination, source) &&
      (zone.destination.kind === 'foundation' || zone.legal === true),
  );

function throwTarget(
  point: Point,
  velocity: Point,
  zones: readonly DropZone[],
  source: Destination | null,
  coneDegrees: number,
): Destination | null {
  const cone = (coneDegrees * Math.PI) / 180;
  let best: { zone: DropZone; angle: number; distance: number } | null = null;
  const inCone = candidatesOf(zones, source).filter(
    (zone) => angleToRect(point, velocity, zone.rect) <= cone,
  );
  // A foundation slot in the cone beats a column: the slot is chosen by position alone, so
  // preferring it reveals nothing about the category.
  const preferred = inCone.some((zone) => zone.destination.kind === 'foundation')
    ? inCone.filter((zone) => zone.destination.kind === 'foundation')
    : inCone;
  for (const zone of preferred) {
    const angle = angleToRect(point, velocity, zone.rect);
    const distance = distanceToRect(point, zone.rect);
    if (
      best === null ||
      angle < best.angle - 1e-9 ||
      (Math.abs(angle - best.angle) <= 1e-9 && distance < best.distance)
    ) {
      best = { zone, angle, distance };
    }
  }
  return best?.zone.destination ?? null;
}

function nearTarget(
  point: Point,
  zones: readonly DropZone[],
  source: Destination | null,
  nearRadius: number,
): Destination | null {
  let best: { zone: DropZone; distance: number } | null = null;
  for (const zone of candidatesOf(zones, source)) {
    const distance = distanceToRect(point, zone.rect);
    if (distance > nearRadius) continue;
    if (best === null || distance < best.distance) best = { zone, distance };
  }
  return best?.zone.destination ?? null;
}

const redirect = (destination: Destination | null): Aim => ({
  destination,
  redirected: destination !== null,
});

/**
 * Where a released card lands. The pile under the finger wins at any speed, except the source
 * column. Otherwise a fast release throws the card at the best target inside the flick's cone,
 * and a slow one lands on the nearest target within reach. Tableau targets must be legal;
 * foundation slots are chosen by position alone.
 */
export function aimDrop(
  point: Point,
  velocity: Point,
  zones: readonly DropZone[],
  source: Destination | null,
  { minSpeed, coneDegrees, nearRadius, help }: AimOptions,
): Aim {
  const under = findDropTarget(point, zones);
  if (!help) return { destination: under, redirected: false };
  const fast = Math.hypot(velocity.x, velocity.y) >= minSpeed;
  const underZone = zones.find((zone) => sameDestination(zone.destination, under));
  const isSource = sameDestination(under, source);
  if (under !== null && !isSource) {
    // A fast release over a pile is a normal drop; a slow one over a column that rejects the
    // move is forgiven when a legal column is within reach.
    const rejects = underZone?.destination.kind === 'tableau' && underZone.legal !== true;
    if (fast || !rejects) return { destination: under, redirected: false };
    const near = nearTarget(point, zones, source, nearRadius);
    return near === null ? { destination: under, redirected: false } : redirect(near);
  }
  if (fast) return redirect(throwTarget(point, velocity, zones, source, coneDegrees));
  if (under !== null) return { destination: under, redirected: false };
  return redirect(nearTarget(point, zones, source, nearRadius));
}
