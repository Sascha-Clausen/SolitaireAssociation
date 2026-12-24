import { arrowOf, conePath, releaseKind } from '@/presentation/drag/aim-geometry';
import type { AimReport } from '@/presentation/drag/throw-aim';

const report = (fast: boolean, redirected: boolean, found: boolean): AimReport => ({
  point: { x: 0, y: 0 },
  velocity: { x: 0, y: 0 },
  speed: 0,
  fast,
  coneDegrees: 30,
  candidates: [],
  aim: { destination: found ? { kind: 'tableau', columnIndex: 0 } : null, redirected },
});

describe('releaseKind', () => {
  it.each([
    [true, true, true, 'throw'],
    [false, true, true, 'nearMiss'],
    [true, false, true, 'underFinger'],
    [false, false, true, 'underFinger'],
    [true, false, false, 'none'],
  ] as const)('names fast %s, redirected %s, found %s "%s"', (fast, redirected, found, kind) => {
    expect(releaseKind(report(fast, redirected, found))).toBe(kind);
  });
});

describe('arrowOf', () => {
  it('points along the flick and grows with its speed, within limits', () => {
    const from = { x: 100, y: 100 };

    expect(arrowOf(from, { x: 1000, y: 0 })?.to).toEqual({ x: 200, y: 100 });
    expect(arrowOf(from, { x: 0, y: 50 })?.to.y).toBeCloseTo(124);
    expect(arrowOf(from, { x: 9000, y: 0 })?.to.x).toBeCloseTo(320);
  });

  it('draws nothing for a finger that stood still', () => {
    expect(arrowOf({ x: 0, y: 0 }, { x: 0, y: 0 })).toBeNull();
  });
});

describe('conePath', () => {
  it('opens the given angle to each side of the flick', () => {
    expect(conePath({ x: 0, y: 0 }, { x: 1, y: 0 }, 30)).toBe(
      'M 0.0 0.0 L 225.2 -130.0 A 260 260 0 0 1 225.2 130.0 Z',
    );
  });
});
