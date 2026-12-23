import { SHUFFLE_CARDS, shufflePose } from '@/presentation/layout/shuffle-pose';

const indices = Array.from({ length: SHUFFLE_CARDS }, (_, index) => index);

describe('shufflePose', () => {
  it.each(indices)('is the same at the start and the end of a round (card %i)', (index) => {
    const start = shufflePose(0, index, 60);
    const end = shufflePose(1, index, 60);

    expect(end.translateX).toBeCloseTo(start.translateX);
    expect(end.rotate).toBeCloseTo(start.rotate);
  });

  it('slides even and odd cards apart as mirror images', () => {
    const even = shufflePose(0.5, 0, 60);
    const odd = shufflePose(0.5, 1, 60);

    expect(even.translateX).toBeLessThan(0);
    expect(odd.translateX).toBeCloseTo(-even.translateX);
    expect(odd.rotate).toBeCloseTo(-even.rotate);
    expect(shufflePose(0.5, 2, 60)).toEqual(even);
  });
});
