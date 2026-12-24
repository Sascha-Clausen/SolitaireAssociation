import {
  flashOpacity,
  rattleAngle,
  settleScale,
  shakeOffset,
} from '@/presentation/layout/card-motion-pose';

describe('card motion poses', () => {
  it.each([
    ['shake', shakeOffset],
    ['rattle', rattleAngle],
    ['flash', flashOpacity],
  ])('starts and ends the %s at rest', (_name, pose) => {
    expect(pose(0)).toBe(0);
    expect(pose(1)).toBe(0);
  });

  it('swings 4 points and 8 degrees to each side', () => {
    expect(shakeOffset(1 / 6)).toBeCloseTo(4);
    expect(shakeOffset(0.5)).toBeCloseTo(-4);
    expect(rattleAngle(0.5)).toBeCloseTo(-8);
  });

  it('grows the settle from 0.86 and never passes the size', () => {
    expect(settleScale(0)).toBeCloseTo(0.86);
    expect(settleScale(1)).toBe(1);
    expect(settleScale(1.2)).toBe(1);
  });
});
