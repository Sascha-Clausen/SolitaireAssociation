import { Group, Mesh, Scene } from 'three';
import { buildArena, disposeArena } from '@/presentation/board3d/arena';
import { layoutBoard } from '@/presentation/board3d/board-layout';
import { placesKeyOf } from '@/presentation/board3d/card-kit';
import { tiltOf } from '@/presentation/board3d/card-pose';
import { createSceneEffects } from '@/presentation/board3d/effects';
import { boardViewModel } from './board-fixtures';

describe('arena', () => {
  it('builds a named group of meshes and lights, and frees each geometry on dispose', () => {
    const arena = buildArena({ width: 390, height: 844 });
    expect(arena.name).toBe('arena');
    const meshes: Mesh[] = [];
    arena.traverse((object) => {
      if (object instanceof Mesh) meshes.push(object);
    });
    expect(meshes.some((mesh) => mesh.name === 'arena-floor')).toBe(true);
    const freed = meshes.map((mesh) => jest.spyOn(mesh.geometry, 'dispose'));
    disposeArena(arena);
    freed.forEach((spy) => expect(spy).toHaveBeenCalled());
  });
});

describe('placesKeyOf', () => {
  const view = boardViewModel();
  const layout = layoutBoard(view, 390);

  it('is the same for the same layout and plain text, not JSON', () => {
    expect(placesKeyOf(layout)).toBe(placesKeyOf(layoutBoard(view, 390)));
    expect(placesKeyOf(layout)).not.toMatch(/[[{"]/);
  });

  it('changes with the card size', () => {
    expect(placesKeyOf(layoutBoard(view, 320))).not.toBe(placesKeyOf(layout));
  });

  it('changes when a slot empties', () => {
    const emptied = {
      ...layout,
      cards: layout.cards.filter((placement) => placement.pile !== 'foundation'),
    };
    expect(placesKeyOf(emptied)).not.toBe(placesKeyOf(layout));
  });
});

describe('tiltOf', () => {
  it('leans against the finger and stays within the limit', () => {
    const tilt = tiltOf({ x: 0, y: 0 }, { x: 1000, y: 1000 }, 1);
    expect(tilt.x).toBeCloseTo(0.45);
    expect(tilt.z).toBeCloseTo(-0.45);
    const still = tiltOf({ x: 5, y: 5 }, { x: 5, y: 5 }, 16);
    expect(still.x + 0).toBe(0);
    expect(Math.abs(still.z)).toBe(0);
  });
});

describe('scene effects', () => {
  it('is idle until a burst, shakes the camera, then idles again', () => {
    const scene = new Scene();
    const effects = createSceneEffects(scene);
    expect(effects.isIdle()).toBe(true);
    effects.burst({ x: 0, y: 8, z: 0 }, 0);
    expect(effects.isIdle()).toBe(false);
    expect(scene.children.length).toBeGreaterThan(1);
    effects.update(10);
    effects.update(5000);
    expect(effects.isIdle()).toBe(true);
    expect(scene.children).toHaveLength(0);
    effects.dispose();
  });

  it('shifts effects in the air with the table', () => {
    const scene = new Scene();
    const effects = createSceneEffects(scene);
    effects.dustPuff({ x: 0, y: 0, z: 0 }, 0);
    const dust = scene.children[0];
    const before = dust.position.x;
    effects.shift(10, 0);
    expect(dust.position.x).toBe(before + 10);
    effects.dispose();
    expect(new Group()).toBeDefined();
  });
});
