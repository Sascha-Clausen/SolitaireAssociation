import { keyLandingPoint } from '@/presentation/layout/lock-mark';

describe('keyLandingPoint', () => {
  const rect = { x: 10, y: 200, width: 60, height: 84 };

  it('lands in the middle of a lock on top of its column', () => {
    expect(keyLandingPoint(rect, false, 22)).toEqual({ x: 40, y: 242 });
  });

  it('lands on the strip of a buried lock, where its mark shows', () => {
    expect(keyLandingPoint(rect, true, 22)).toEqual({ x: 40, y: 211 });
  });
});
