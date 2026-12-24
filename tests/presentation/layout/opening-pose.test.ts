import {
  openingCardPose,
  openingTitlePose,
  screensOpacity,
} from '@/presentation/layout/opening-pose';

const WIDTH = 80;
const spreadAt = (t: number) => openingCardPose(t, 2, WIDTH).translateX;

describe('the opening', () => {
  it('starts and rests as the open fan of the system splash, mirrored around the middle card', () => {
    const [left, middle, right] = [0, 1, 2].map((index) => openingCardPose(0, index, WIDTH));

    expect(right!.translateX).toBeGreaterThan(0);
    expect(right!.rotate).toBeGreaterThan(0);
    expect(left!.translateX).toBeCloseTo(-right!.translateX);
    expect(left!.rotate).toBeCloseTo(-right!.rotate);
    expect(middle!.translateX).toBeCloseTo(0);
    expect(middle!.rotate).toBeCloseTo(0);
    expect(spreadAt(1)).toBeCloseTo(spreadAt(0));
  });

  it('closes the fan once on the way', () => {
    const steps = Array.from({ length: 101 }, (_, step) => spreadAt(step / 100));

    expect(Math.min(...steps)).toBeCloseTo(0, 0);
    expect(Math.max(...steps)).toBeCloseTo(spreadAt(0));
  });

  it('shows the title before the screens fade in', () => {
    expect(openingTitlePose(0).opacity).toBe(0);
    expect(openingTitlePose(0.7)).toEqual({ opacity: 1, translateY: 0 });
    expect(screensOpacity(0.7)).toBe(0);
    expect(screensOpacity(1)).toBe(1);
  });
});
