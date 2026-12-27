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

export type AimCandidate = {
  readonly destination: Destination;
  /** The visible part of the pile. */
  readonly rect: Rect;
};

/** A release and how it was aimed, for the Throw lab's overlay (`docs/game-rules.md` §12.4). */
export type AimReport = {
  /** The centre of the grabbed card at release, in window coordinates. */
  readonly point: Point;
  readonly velocity: Point;
  /** Points per second. */
  readonly speed: number;
  /** True when the speed reaches the minimum throw speed. */
  readonly fast: boolean;
  readonly coneDegrees: number;
  /**
   * The piles that competed: for a throw those in the cone, before the foundation preference; for
   * a near miss those within reach; for a drop under the finger that pile alone. It never says
   * whether a foundation slot is legal (`docs/adr/0022-forgiving-drag-throw-and-near-misses.md`).
   */
  readonly candidates: readonly AimCandidate[];
  readonly aim: Aim;
};

/** The piles that competed for a release, and where it lands. */
type Choice = Pick<AimReport, 'candidates' | 'aim'>;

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

/** The part of a zone's rectangle the player can see, or `null` when it is scrolled out of view. */
const visibleRect = (zone: DropZone): Rect | null => {
  if (!zone.clip) return zone.rect;
  const x = Math.max(zone.rect.x, zone.clip.x);
  const y = Math.max(zone.rect.y, zone.clip.y);
  const right = Math.min(zone.rect.x + zone.rect.width, zone.clip.x + zone.clip.width);
  const bottom = Math.min(zone.rect.y + zone.rect.height, zone.clip.y + zone.clip.height);
  return right > x && bottom > y ? { x, y, width: right - x, height: bottom - y } : null;
};

/**
 * Legal tableau columns and every foundation slot, by their visible part: foundation aim never
 * reveals legality, and a pile scrolled out of view is never a target.
 */
const candidatesOf = (
  zones: readonly DropZone[],
  source: Destination | null,
  includeFoundation = true,
): readonly AimCandidate[] =>
  zones.flatMap((zone) => {
    if (sameDestination(zone.destination, source)) return [];
    const aimable =
      zone.destination.kind === 'foundation' ? includeFoundation : zone.legal === true;
    const rect = aimable ? visibleRect(zone) : null;
    return rect === null ? [] : [{ destination: zone.destination, rect }];
  });

function throwTarget(
  point: Point,
  velocity: Point,
  zones: readonly DropZone[],
  source: Destination | null,
  coneDegrees: number,
): Choice {
  const cone = (coneDegrees * Math.PI) / 180;
  let best: { zone: AimCandidate; angle: number; distance: number } | null = null;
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
  return { candidates: inCone, aim: redirect(best?.zone.destination ?? null) };
}

function nearTarget(
  point: Point,
  zones: readonly DropZone[],
  source: Destination | null,
  nearRadius: number,
  includeFoundation: boolean,
  home: Rect | null,
): Choice {
  let best: { zone: AimCandidate; distance: number } | null = null;
  const inReach = candidatesOf(zones, source, includeFoundation).filter(
    (zone) => distanceToRect(point, zone.rect) <= nearRadius,
  );
  for (const zone of inReach) {
    const distance = distanceToRect(point, zone.rect);
    if (best === null || distance < best.distance) best = { zone, distance };
  }
  const goesHome = best !== null && home !== null && distanceToRect(point, home) <= best.distance;
  return {
    candidates: inReach,
    aim: redirect(goesHome ? null : (best?.zone.destination ?? null)),
  };
}

const redirect = (destination: Destination | null): Aim => ({
  destination,
  redirected: destination !== null,
});

/** The drop on the pile under the finger, or the snap-back when there is none. */
function underFinger(zones: readonly DropZone[], under: Destination | null): Choice {
  const zone = zones.find((candidate) => sameDestination(candidate.destination, under));
  const candidates =
    zone === undefined
      ? []
      : [{ destination: zone.destination, rect: visibleRect(zone) ?? zone.rect }];
  return { candidates, aim: { destination: under, redirected: false } };
}

function choose(
  point: Point,
  velocity: Point,
  zones: readonly DropZone[],
  source: Destination | null,
  { coneDegrees, nearRadius, help }: AimOptions,
  fast: boolean,
  home: Rect | null,
): Choice {
  const under = findDropTarget(point, zones);
  if (!help) return underFinger(zones, under);
  const underZone = zones.find((zone) => sameDestination(zone.destination, under));
  const isSource = sameDestination(under, source);
  if (under !== null && !isSource) {
    // A fast release over a pile is a normal drop; a slow one over a column that rejects the
    // move is forgiven when a legal column is within reach. Never a foundation slot: the
    // rejected column drop is free, a wrong slot would cost a move. Nearer to the waste card's
    // own pile, the drop stays rejected.
    const rejects = underZone?.destination.kind === 'tableau' && underZone.legal !== true;
    if (fast || !rejects) return underFinger(zones, under);
    const near = nearTarget(point, zones, source, nearRadius, false, home);
    return near.aim.destination === null ? underFinger(zones, under) : near;
  }
  if (fast) return throwTarget(point, velocity, zones, source, coneDegrees);
  if (under !== null) return underFinger(zones, under);
  return nearTarget(point, zones, source, nearRadius, true, home);
}

/** Like `aimDrop`, and also says how the release was aimed. */
export function explainAim(
  point: Point,
  velocity: Point,
  zones: readonly DropZone[],
  source: Destination | null,
  options: AimOptions,
  home: Rect | null = null,
): AimReport {
  const speed = Math.hypot(velocity.x, velocity.y);
  const fast = speed >= options.minSpeed;
  return {
    point,
    velocity,
    speed,
    fast,
    coneDegrees: options.coneDegrees,
    ...choose(point, velocity, zones, source, options, fast, home),
  };
}

/**
 * Where a released card lands. The pile under the finger wins at any speed, except the source
 * column. Otherwise a fast release throws the card at the best target inside the flick's cone,
 * and a slow one lands on the nearest target within reach. Tableau targets must be legal;
 * foundation slots are chosen by position alone. `home` is the pile a waste card came from: no
 * target itself, but a slow release at least as near to it as to every target is no near miss.
 */
export function aimDrop(
  point: Point,
  velocity: Point,
  zones: readonly DropZone[],
  source: Destination | null,
  options: AimOptions,
  home: Rect | null = null,
): Aim {
  return explainAim(point, velocity, zones, source, options, home).aim;
}
