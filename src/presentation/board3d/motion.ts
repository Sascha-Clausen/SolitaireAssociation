import { createRandom } from '@/domain/generation/random';

/** A point in the 3D scene, in board points; y is the height above the table. */
export type Vec3 = {
  readonly x: number;
  readonly y: number;
  readonly z: number;
};

/** How long a card flight lasts, and the delay between cards of one stack. */
export const FLIGHT_MS = 420;
export const STACK_STAGGER_MS = 45;
/** How long the landing squash lasts. */
export const LANDING_MS = 220;
/** How long the camera shakes after a category completes, and its strongest offset in points. */
export const SHAKE_MS = 450;
const SHAKE_POINTS = 7;
/** How high an arc rises: a share of the distance, within these bounds, in points. */
const ARC_SHARE = 0.4;
const ARC_MIN = 40;
const ARC_MAX = 170;
/** Gravity on burst particles, in points per second squared. */
const GRAVITY = 900;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export type FlightPose = {
  readonly position: Vec3;
  /** Turn around the card's long axis, in radians: one full flip over the flight. */
  readonly spin: number;
};

/** Where a flying card is at `t` (0 to 1): an arc over the table with one full flip. */
export function flightPose(from: Vec3, to: Vec3, t: number): FlightPose {
  const progress = clamp01(t);
  if (progress === 0) {
    return { position: from, spin: 0 };
  }
  const eased = easeInOut(progress);
  const distance = Math.hypot(to.x - from.x, to.z - from.z);
  const arc = Math.min(ARC_MAX, Math.max(ARC_MIN, distance * ARC_SHARE));
  return {
    position: {
      x: from.x + (to.x - from.x) * eased,
      y: from.y + (to.y - from.y) * eased + arc * 4 * progress * (1 - progress),
      z: from.z + (to.z - from.z) * eased,
    },
    spin: 2 * Math.PI * eased,
  };
}

/** The landing squash at `t` (0 to 1): flatter and wider, then back to normal. */
export function landingScale(t: number): { readonly spread: number; readonly height: number } {
  const progress = clamp01(t);
  if (progress === 0 || progress === 1) {
    return { spread: 1, height: 1 };
  }
  const pulse = Math.sin(Math.PI * progress) * (1 - progress);
  return { spread: 1 + 0.45 * pulse, height: 1 - 0.9 * pulse };
}

/** The camera offset at `t` (0 to 1) of a shake: strong at first, settling to zero. */
export function shakeOffset(t: number, seed: number): { readonly x: number; readonly y: number } {
  if (t >= 1) {
    return { x: 0, y: 0 };
  }
  const progress = clamp01(t);
  const strength = SHAKE_POINTS * (1 - progress) ** 2;
  const phase = seed * 1.7;
  return {
    x: strength * Math.sin(progress * 47 + phase),
    y: strength * Math.cos(progress * 39 + phase * 0.6),
  };
}

export type BurstParticle = {
  readonly velocity: Vec3;
  /** Turns per second around its own axis. */
  readonly spin: number;
  /** Index into the confetti colours. */
  readonly colorIndex: number;
};

/** A seeded burst: particles thrown up and out in every direction. */
export function burstParticles(count: number, seed: number): readonly BurstParticle[] {
  const random = createRandom(seed);
  const unit = () => random.nextInt(0, 1000) / 1000;
  return Array.from({ length: count }, () => {
    const angle = unit() * 2 * Math.PI;
    const speed = 120 + unit() * 260;
    return {
      velocity: {
        x: Math.cos(angle) * speed,
        y: 260 + unit() * 380,
        z: Math.sin(angle) * speed,
      },
      spin: 1 + unit() * 4,
      colorIndex: random.nextInt(0, 5),
    };
  });
}

/** Where a burst particle is `seconds` after the burst. */
export function particlePosition(origin: Vec3, particle: BurstParticle, seconds: number): Vec3 {
  return {
    x: origin.x + particle.velocity.x * seconds,
    y: origin.y + particle.velocity.y * seconds - (GRAVITY * seconds * seconds) / 2,
    z: origin.z + particle.velocity.z * seconds,
  };
}
