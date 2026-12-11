import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  PlaneGeometry,
  SphereGeometry,
  type BufferGeometry,
  type Material,
} from 'three';
import type { Size } from './board-camera';
import type { Vec3 } from './motion';

/** The cartoon palette of the toy-box arena. */
export const ARENA = {
  background: '#FFE3B3',
  floor: '#F7C77E',
  mat: '#3DBE7A',
  walls: ['#FF5A5F', '#4C9AFF', '#FFC93C', '#3DDC97'],
  toys: ['#FF8C42', '#B388FF', '#4CC9F0', '#FF4D6D', '#3DDC97'],
  cannon: '#5B5F97',
  spotlight: '#FFF6C9',
};

export const toon = (color: string) => new MeshToonMaterial({ color });

/** The toy-box arena for a region, as one group so a new region can replace it whole. */
export function buildArena(region: Size): Group {
  const arena = new Group();
  arena.name = 'arena';
  const add = (name: string, geometry: BufferGeometry, material: Material, at: Vec3) => {
    const mesh = new Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(at.x, at.y, at.z);
    arena.add(mesh);
    return mesh;
  };
  const halfW = region.width / 2;
  const halfH = region.height / 2;

  const floor = add(
    'arena-floor',
    new PlaneGeometry(region.width * 4, region.height * 3),
    toon(ARENA.floor),
    { x: 0, y: -4, z: 0 },
  );
  floor.rotation.x = -Math.PI / 2;
  const mat = add(
    'arena-mat',
    new PlaneGeometry(region.width + 16, region.height + 16),
    toon(ARENA.mat),
    { x: 0, y: -2, z: 0 },
  );
  mat.rotation.x = -Math.PI / 2;

  // Four walls of the toy box: tall at the back and sides, low at the front so they never hide
  // the board from the camera.
  const margin = 40;
  add(
    'arena-wall-back',
    new BoxGeometry(region.width + 2 * margin + 30, 90, 30),
    toon(ARENA.walls[0]),
    {
      x: 0,
      y: 41,
      z: -halfH - margin,
    },
  );
  add(
    'arena-wall-front',
    new BoxGeometry(region.width + 2 * margin + 30, 10, 30),
    toon(ARENA.walls[1]),
    {
      x: 0,
      y: 1,
      z: halfH + margin + 60,
    },
  );
  for (const [side, color] of [
    [-1, ARENA.walls[2]],
    [1, ARENA.walls[3]],
  ] as const) {
    add(
      `arena-wall-${side < 0 ? 'left' : 'right'}`,
      new BoxGeometry(30, 60, region.height + 2 * margin),
      toon(color),
      {
        x: side * (halfW + margin),
        y: 26,
        z: 0,
      },
    );
  }

  // Toys around the box: blocks, a ball, two confetti cannons and spotlights.
  const blocks: readonly [number, number, number][] = [
    [-halfW - 10, -halfH - 10, 34],
    [halfW + 14, -halfH - 4, 28],
    [-halfW - 6, -halfH + 60, 24],
    [halfW + 8, -halfH + 90, 22],
  ];
  blocks.forEach(([x, z, size], index) => {
    const block = add(
      `toy-block-${index}`,
      new BoxGeometry(size, size, size),
      toon(ARENA.toys[index]),
      {
        x,
        y: size / 2 + 30,
        z,
      },
    );
    block.rotation.y = 0.4 * (index + 1);
  });
  add('toy-ball', new SphereGeometry(20, 16, 12), toon(ARENA.toys[4]), {
    x: halfW + 30,
    y: 50,
    z: -halfH + 30,
  });
  for (const side of [-1, 1]) {
    const cannon = add('confetti-cannon', new CylinderGeometry(9, 13, 44, 12), toon(ARENA.cannon), {
      x: side * (halfW - 4),
      y: 60,
      z: -halfH - margin + 6,
    });
    cannon.rotation.z = side * 0.5;
    cannon.rotation.x = 0.4;
    const spotlight = add(
      'spotlight',
      new ConeGeometry(120, 400, 20, 1, true),
      new MeshBasicMaterial({
        color: ARENA.spotlight,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
      }),
      { x: side * halfW * 0.6, y: 200, z: -halfH * 0.3 },
    );
    spotlight.rotation.z = side * 0.25;
  }

  const sky = new HemisphereLight('#FFFFFF', '#C98B4E', 1.6);
  sky.name = 'light-hemisphere';
  arena.add(sky);
  const sun = new DirectionalLight('#FFFFFF', 1.8);
  sun.name = 'light-sun';
  sun.position.set(-region.width * 0.4, region.height * 1.2, region.height * 0.8);
  arena.add(sun);
  return arena;
}

/** Frees an arena's geometries and materials; each is built for that arena alone. */
export function disposeArena(group: Group): void {
  group.traverse((object) => {
    if (object instanceof Mesh) {
      object.geometry.dispose();
      (object.material as Material).dispose();
    }
  });
}
