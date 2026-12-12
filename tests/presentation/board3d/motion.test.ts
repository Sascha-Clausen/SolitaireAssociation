import {
  burstParticles,
  FLIGHT_MS,
  flightPose,
  landingScale,
  particlePosition,
  shakeOffset,
} from '@/presentation/board3d/motion';

const from = { x: 0, y: 0, z: 0 };
const to = { x: 200, y: 0, z: 100 };

describe('flightPose', () => {
  it('starts at the source and ends at the target, flat and unspun', () => {
    expect(flightPose(from, to, 0)).toEqual({ position: from, spin: 0 });
    const end = flightPose(from, to, 1);
    expect(end.position.x).toBeCloseTo(200);
    expect(end.position.y).toBeCloseTo(0);
    expect(end.position.z).toBeCloseTo(100);
    expect(end.spin).toBeCloseTo(2 * Math.PI);
  });

  it('arcs above the table, highest in the middle', () => {
    const middle = flightPose(from, to, 0.5);
    expect(middle.position.y).toBeGreaterThan(30);
    expect(middle.position.y).toBeGreaterThan(flightPose(from, to, 0.25).position.y);
    expect(middle.position.y).toBeGreaterThan(flightPose(from, to, 0.75).position.y);
  });

  it('clamps t outside 0 to 1, and lasts a short beat', () => {
    expect(flightPose(from, to, 2)).toEqual(flightPose(from, to, 1));
    expect(FLIGHT_MS).toBeGreaterThanOrEqual(300);
    expect(FLIGHT_MS).toBeLessThanOrEqual(600);
  });
});

describe('landingScale', () => {
  it('squashes flat and wide, then springs back to normal', () => {
    expect(landingScale(0)).toEqual({ spread: 1, height: 1 });
    expect(landingScale(1)).toEqual({ spread: 1, height: 1 });
    const squash = landingScale(0.3);
    expect(squash.height).toBeLessThan(0.85);
    expect(squash.spread).toBeGreaterThan(1.05);
  });
});

describe('shakeOffset', () => {
  it('shakes at first and settles to zero', () => {
    const early = shakeOffset(0.1, 7);
    expect(Math.hypot(early.x, early.y)).toBeGreaterThan(0.5);
    expect(shakeOffset(1, 7)).toEqual({ x: 0, y: 0 });
    expect(shakeOffset(1.5, 7)).toEqual({ x: 0, y: 0 });
  });
});

describe('burst particles', () => {
  it('gives the same burst for the same seed, flying up and out', () => {
    const burst = burstParticles(24, 42);
    expect(burst).toHaveLength(24);
    expect(burstParticles(24, 42)).toEqual(burst);
    expect(burstParticles(24, 43)).not.toEqual(burst);
    for (const particle of burst) {
      expect(particle.velocity.y).toBeGreaterThan(0);
    }
  });

  it('falls back under gravity', () => {
    const [particle] = burstParticles(1, 1);
    const origin = { x: 10, y: 0, z: 10 };
    const rising = particlePosition(origin, particle, 0.1);
    const later = particlePosition(origin, particle, 3);
    expect(rising.y).toBeGreaterThan(0);
    expect(later.y).toBeLessThan(rising.y);
    expect(particlePosition(origin, particle, 0)).toEqual(origin);
  });
});
