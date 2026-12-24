import { wasteStripWidth } from '@/presentation/layout/card-layout';
import { drawTurnDistance, drawTurnPose } from '@/presentation/layout/draw-turn';
import { spacing } from '@/presentation/theme';

describe('drawTurnDistance', () => {
  it('reaches from the place in the fan to the draw pile', () => {
    expect(drawTurnDistance(70, 0)).toBe(70 + spacing.md);
    expect(drawTurnDistance(70, 2)).toBe(70 + spacing.md + 2 * wasteStripWidth(70));
  });
});

describe('drawTurnPose', () => {
  it('starts as a flat back on the draw pile', () => {
    const pose = drawTurnPose(0, 100);

    expect(pose.translateX).toBeCloseTo(100);
    expect(pose.scale).toBeCloseTo(1);
    expect(pose.showsFace).toBe(false);
    expect(pose.angle).toBeCloseTo(0);
  });

  it('stands on its edge halfway, lifted, where the back gives way to the face', () => {
    const before = drawTurnPose(0.499, 100);
    const after = drawTurnPose(0.5, 100);

    expect(before.showsFace).toBe(false);
    expect(before.angle).toBeCloseTo(-90, 0);
    expect(after.showsFace).toBe(true);
    expect(after.angle).toBeCloseTo(90);
    expect(after.translateX).toBeCloseTo(50);
    expect(after.scale).toBeGreaterThan(1);
  });

  it('ends as a flat face at its place', () => {
    const pose = drawTurnPose(1, 100);

    expect(pose.translateX).toBeCloseTo(0);
    expect(pose.scale).toBeCloseTo(1);
    expect(pose.showsFace).toBe(true);
    expect(pose.angle).toBeCloseTo(0);
  });
});
