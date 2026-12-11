import { PerspectiveCamera, Plane, Raycaster, Vector2, Vector3 } from 'three';
import type { Point } from '../drag/drop-zones';

export type Size = {
  readonly width: number;
  readonly height: number;
};

/** The camera over the table and the board region it frames, in board points. */
export type BoardView = {
  readonly camera: PerspectiveCamera;
  readonly viewport: Size;
  readonly region: Size;
};

/** Vertical field of view, in degrees. */
const FIELD_OF_VIEW = 38;
/** Screen margin kept free around the board, as a fraction of the half-viewport. */
const MARGIN = 0.02;
const TABLE = new Plane(new Vector3(0, 1, 0), 0);

/** Board points map to the table: x to the right, y toward the player; the region is centred. */
export function boardToWorld(point: Point, region: Size, height = 0): Vector3 {
  return new Vector3(point.x - region.width / 2, height, point.y - region.height / 2);
}

/** Straight above the board's centre; the far edge of the table is the top of the screen. */
function placeCamera(camera: PerspectiveCamera, distance: number): void {
  camera.up.set(0, 0, -1);
  camera.position.set(0, distance, 0);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
}

function fits(camera: PerspectiveCamera, region: Size): boolean {
  const limit = 1 - MARGIN;
  return [
    { x: 0, y: 0 },
    { x: region.width, y: 0 },
    { x: 0, y: region.height },
    { x: region.width, y: region.height },
  ].every((corner) => {
    const ndc = boardToWorld(corner, region).project(camera);
    return Math.abs(ndc.x) <= limit && Math.abs(ndc.y) <= limit;
  });
}

/**
 * A camera straight above the table that shows the whole board as large as it fits. The region
 * is at least the viewport's shape, so a short board keeps the same card size as a full one.
 */
export function frameBoard(viewport: Size, board: Size): BoardView {
  const region = {
    width: board.width,
    height: Math.max(board.height, (board.width * viewport.height) / viewport.width),
  };
  const camera = new PerspectiveCamera(FIELD_OF_VIEW, viewport.width / viewport.height, 1, 20000);

  let near = 1;
  let far = 20000;
  for (let step = 0; step < 40; step += 1) {
    const middle = (near + far) / 2;
    placeCamera(camera, middle);
    if (fits(camera, region)) far = middle;
    else near = middle;
  }
  placeCamera(camera, far);
  camera.near = Math.max(1, far / 20);
  camera.far = far * 4;
  camera.updateProjectionMatrix();

  return { camera, viewport, region };
}

/** The screen point, in view points, where a table point appears. */
export function boardToScreen(point: Point, view: BoardView, height = 0): Point {
  const ndc = boardToWorld(point, view.region, height).project(view.camera);
  return {
    x: ((ndc.x + 1) / 2) * view.viewport.width,
    y: ((1 - ndc.y) / 2) * view.viewport.height,
  };
}

/** The table point under a touch, in board points, or `null` when the touch misses the table. */
export function screenToBoard(point: Point, view: BoardView): Point | null {
  const ndc = new Vector2(
    (point.x / view.viewport.width) * 2 - 1,
    1 - (point.y / view.viewport.height) * 2,
  );
  const raycaster = new Raycaster();
  raycaster.setFromCamera(ndc, view.camera);
  const hit = raycaster.ray.intersectPlane(TABLE, new Vector3());
  if (hit === null) {
    return null;
  }
  return { x: hit.x + view.region.width / 2, y: hit.z + view.region.height / 2 };
}

/**
 * Slides the camera across the table plane to (x, z), keeping its height, and refreshes
 * matrixWorld.
 */
function moveCameraTo(camera: PerspectiveCamera, x: number, z: number): void {
  camera.position.x = x;
  camera.position.z = z;
  camera.updateMatrixWorld();
}

/**
 * Runs `draw` with the camera slid by `offset` across the table plane (the shake: x along world x,
 * y along world z, the height unchanged), then puts it back exactly, matrixWorld included, so a
 * touch after the frame hits the same table point.
 */
export function withCameraShake<T>(camera: PerspectiveCamera, offset: Point, draw: () => T): T {
  const { x, z } = camera.position;
  moveCameraTo(camera, x + offset.x, z + offset.y);
  try {
    return draw();
  } finally {
    moveCameraTo(camera, x, z);
  }
}
