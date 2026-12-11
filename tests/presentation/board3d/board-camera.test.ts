import { boardToScreen, frameBoard, screenToBoard } from '@/presentation/board3d/board-camera';

const VIEWPORT = { width: 390, height: 600 };

describe('frameBoard', () => {
  it('fits every corner of a tall board inside the viewport', () => {
    const view = frameBoard(VIEWPORT, { width: 390, height: 900 });
    const corners = [
      { x: 0, y: 0 },
      { x: 390, y: 0 },
      { x: 0, y: 900 },
      { x: 390, y: 900 },
    ].map((corner) => boardToScreen(corner, view));

    for (const corner of corners) {
      expect(corner.x).toBeGreaterThanOrEqual(0);
      expect(corner.x).toBeLessThanOrEqual(VIEWPORT.width);
      expect(corner.y).toBeGreaterThanOrEqual(0);
      expect(corner.y).toBeLessThanOrEqual(VIEWPORT.height);
    }
  });

  it('frames at least the viewport shape, so a short board keeps its cards large', () => {
    const short = frameBoard(VIEWPORT, { width: 390, height: 300 });
    const exact = frameBoard(VIEWPORT, { width: 390, height: 600 });

    expect(short.region).toEqual({ width: 390, height: 600 });
    expect(boardToScreen({ x: 195, y: 100 }, short)).toEqual(
      boardToScreen({ x: 195, y: 100 }, exact),
    );
  });

  it('uses most of the viewport width at the near edge', () => {
    const view = frameBoard(VIEWPORT, { width: 390, height: 600 });
    const left = boardToScreen({ x: 0, y: 600 }, view);
    const right = boardToScreen({ x: 390, y: 600 }, view);

    expect(right.x - left.x).toBeGreaterThan(VIEWPORT.width * 0.8);
  });

  it('tilts toward the player: the far edge looks narrower than the near edge', () => {
    const view = frameBoard(VIEWPORT, { width: 390, height: 600 });
    const farWidth =
      boardToScreen({ x: 390, y: 0 }, view).x - boardToScreen({ x: 0, y: 0 }, view).x;
    const nearWidth =
      boardToScreen({ x: 390, y: 600 }, view).x - boardToScreen({ x: 0, y: 600 }, view).x;

    expect(farWidth).toBeLessThan(nearWidth);
    expect(boardToScreen({ x: 0, y: 0 }, view).y).toBeLessThan(
      boardToScreen({ x: 0, y: 600 }, view).y,
    );
  });
});

describe('screenToBoard', () => {
  it('returns the table point under a touch', () => {
    const view = frameBoard(VIEWPORT, { width: 390, height: 700 });

    for (const point of [
      { x: 20, y: 30 },
      { x: 195, y: 350 },
      { x: 370, y: 690 },
    ]) {
      const back = screenToBoard(boardToScreen(point, view), view);
      expect(back?.x).toBeCloseTo(point.x, 3);
      expect(back?.y).toBeCloseTo(point.y, 3);
    }
  });

  it('returns null when the touch looks above the horizon', () => {
    const view = frameBoard(VIEWPORT, { width: 390, height: 700 });
    expect(screenToBoard({ x: 195, y: -100000 }, view)).toBeNull();
  });
});
