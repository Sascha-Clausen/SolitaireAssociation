import { Mesh, MeshBasicMaterial, ShapeGeometry } from 'three';
import droidSansBold from '@/assets/fonts/droid-sans-bold.typeface.json';
import { FontLoader, type Font } from 'three/examples/jsm/loaders/FontLoader.js';
import { colors } from '../theme';

export type { Font };

/** Droid Sans Bold, cut to the Latin letters the word bank uses (Apache 2.0, NOTICE beside it). */
export function loadWordFont(): Font {
  return new FontLoader().parse(droidSansBold);
}

export type WordMeshOptions = {
  /** Letter size in board points. */
  readonly size: number;
  /** The widest the word may be; a wider word shrinks to fit. */
  readonly maxWidth: number;
  readonly color?: string;
};

export type WordMeshCache = {
  /**
   * A word lying flat on a card face, centred on its origin and read from the player's side: the
   * top of the letters points away from the player. A word wider than `maxWidth` shrinks to fit.
   * Each mesh counts as one use of its shape until `release` lets it go.
   */
  readonly create: (text: string, options: WordMeshOptions) => Mesh;
  /**
   * Lets go of the shape a word mesh shows. Once no mesh shows it, the shape is freed and dropped
   * from the cache, so the next `create` for that word makes a new one.
   */
  readonly release: (mesh: Mesh) => void;
  /** Frees every shape and colour the cache still holds. */
  readonly dispose: () => void;
};

/** The word shapes and colours of one scene; a scene owns its cache, so no GPU state is shared. */
export function createWordMeshCache(font: Font): WordMeshCache {
  const geometries = new Map<string, ShapeGeometry>();
  /** How many meshes show each cached word shape. */
  const useCounts = new Map<string, number>();
  const materials = new Map<string, MeshBasicMaterial>();

  /** One geometry per word and size, centred on its origin, shared by every card that shows it. */
  function wordGeometry(text: string, size: number): ShapeGeometry {
    const key = `${size}|${text}`;
    const cached = geometries.get(key);
    if (cached) {
      return cached;
    }
    const geometry = new ShapeGeometry(font.generateShapes(text, size), 3);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    if (box) {
      geometry.translate(-(box.max.x + box.min.x) / 2, -(box.max.y + box.min.y) / 2, 0);
    }
    geometry.userData.key = key;
    geometries.set(key, geometry);
    return geometry;
  }

  function wordMaterial(color: string): MeshBasicMaterial {
    const cached = materials.get(color);
    if (cached) {
      return cached;
    }
    const created = new MeshBasicMaterial({ color });
    materials.set(color, created);
    return created;
  }

  return {
    create: (text, options) => {
      const geometry = wordGeometry(text, options.size);
      const key = geometry.userData.key as string;
      useCounts.set(key, (useCounts.get(key) ?? 0) + 1);
      const box = geometry.boundingBox;
      const width = box ? box.max.x - box.min.x : 0;
      const mesh = new Mesh(geometry, wordMaterial(options.color ?? colors.text));
      mesh.name = 'word';
      mesh.rotation.x = -Math.PI / 2;
      const fit = width > options.maxWidth ? options.maxWidth / width : 1;
      mesh.scale.set(fit, fit, 1);
      return mesh;
    },
    release: (mesh) => {
      const key = mesh.geometry.userData.key as string;
      const remaining = (useCounts.get(key) ?? 0) - 1;
      if (remaining > 0) {
        useCounts.set(key, remaining);
        return;
      }
      useCounts.delete(key);
      geometries.delete(key);
      mesh.geometry.dispose();
    },
    dispose: () => {
      geometries.forEach((geometry) => geometry.dispose());
      geometries.clear();
      useCounts.clear();
      materials.forEach((material) => material.dispose());
      materials.clear();
    },
  };
}
