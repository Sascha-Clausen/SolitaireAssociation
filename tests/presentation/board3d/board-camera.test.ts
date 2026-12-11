import type { PerspectiveCamera } from 'three';
import {
  boardToScreen,
  frameBoard,
  screenToBoard,
  withCameraShake,
} from '@/presentation/board3d/board-camera';

const VIEWPORT = { width: 390, height: 600 };
const BOARD = { width: 390, height: 700 };
const SHAKE = { x: 6, y: -4 };

function cameraPosition(camera: PerspectiveCamera): { x: number; y: number; z: number } {
  const { x, y, z } = camera.position;
  return { x, y, z };
}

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

  it('looks straight down: the far edge looks as wide as the near edge', () => {
    const view = frameBoard(VIEWPORT, { width: 390, height: 600 });
    const farWidth =
      boardToScreen({ x: 390, y: 0 }, view).x - boardToScreen({ x: 0, y: 0 }, view).x;
    const nearWidth =
      boardToScreen({ x: 390, y: 600 }, view).x - boardToScreen({ x: 0, y: 600 }, view).x;

    expect(farWidth).toBeCloseTo(nearWidth, 3);
    expect(boardToScreen({ x: 0, y: 0 }, view).y).toBeLessThan(
      boardToScreen({ x: 0, y: 600 }, view).y,
    );
  });
});

describe('screenToBoard', () => {
  it('returns the table point under a touch', () => {
    const view = frameBoard(VIEWPORT, BOARD);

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
});

describe('withCameraShake', () => {
  it('shifts the camera by the offset while drawing, then puts it back', () => {
    const view = frameBoard(VIEWPORT, BOARD);
    const start = cameraPosition(view.camera);
    let during = { x: Number.NaN, y: Number.NaN, z: Number.NaN };

    withCameraShake(view.camera, SHAKE, () => {
      during = cameraPosition(view.camera);
    });

    expect(during.x).toBeCloseTo(start.x + SHAKE.x, 6);
    expect(during.z).toBeCloseTo(start.z + SHAKE.y, 6);
    expect(view.camera.position.x).toBeCloseTo(start.x, 6);
    expect(view.camera.position.y).toBeCloseTo(start.y, 6);
    expect(view.camera.position.z).toBeCloseTo(start.z, 6);
  });

  it('keeps the camera height while the shake slides it across the table', () => {
    const view = frameBoard(VIEWPORT, BOARD);
    const height = view.camera.position.y;
    let duringHeight = Number.NaN;

    withCameraShake(view.camera, SHAKE, () => {
      duringHeight = view.camera.position.y;
    });

    expect(duringHeight).toBeCloseTo(height, 6);
  });

  it('restores the camera matrixWorld after the frame', () => {
    const view = frameBoard(VIEWPORT, BOARD);
    const before = view.camera.matrixWorld.clone();

    withCameraShake(view.camera, SHAKE, () => undefined);

    expect(view.camera.matrixWorld.equals(before)).toBe(true);
  });

  it('keeps a touch after a shaken frame on the same table point', () => {
    const view = frameBoard(VIEWPORT, BOARD);
    const touch = boardToScreen({ x: 195, y: 350 }, view);
    const before = screenToBoard(touch, view);

    withCameraShake(view.camera, SHAKE, () => undefined);
    const after = screenToBoard(touch, view);

    expect(before).not.toBeNull();
    expect(after?.x).toBeCloseTo(before?.x ?? Number.NaN, 3);
    expect(after?.y).toBeCloseTo(before?.y ?? Number.NaN, 3);
  });

  it('returns what draw returns', () => {
    const view = frameBoard(VIEWPORT, BOARD);

    expect(withCameraShake(view.camera, SHAKE, () => 'drawn')).toBe('drawn');
  });
});
