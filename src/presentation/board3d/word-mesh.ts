import { Mesh, MeshBasicMaterial, ShapeGeometry } from 'three';
import { FontLoader, type Font } from 'three/examples/jsm/loaders/FontLoader.js';
import { colors } from '../theme';

export type { Font };

/** Droid Sans Bold, cut to the Latin letters the word bank uses (Apache 2.0, NOTICE beside it). */
export function loadWordFont(): Font {
  return new FontLoader().parse(require('../../../assets/fonts/droid-sans-bold.typeface.json'));
}

export type WordMeshOptions = {
  /** Letter size in board points. */
  readonly size: number;
  /** The widest the word may be; a wider word shrinks to fit. */
  readonly maxWidth: number;
  readonly color?: string;
};

const geometries = new Map<string, ShapeGeometry>();
const materials = new Map<string, MeshBasicMaterial>();

/** One geometry per word and size, centred on its origin, shared by every card that shows it. */
function wordGeometry(font: Font, text: string, size: number): ShapeGeometry {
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
  geometries.set(key, geometry);
  return geometry;
}

function material(color: string): MeshBasicMaterial {
  const cached = materials.get(color);
  if (cached) {
    return cached;
  }
  const created = new MeshBasicMaterial({ color });
  materials.set(color, created);
  return created;
}

/**
 * A word lying flat on a card face, centred on its origin and read from the player's side: the
 * top of the letters points away from the player. A word wider than `maxWidth` shrinks to fit.
 */
export function createWordMesh(font: Font, text: string, options: WordMeshOptions): Mesh {
  const geometry = wordGeometry(font, text, options.size);
  const box = geometry.boundingBox;
  const width = box ? box.max.x - box.min.x : 0;
  const mesh = new Mesh(geometry, material(options.color ?? colors.text));
  mesh.name = 'word';
  mesh.rotation.x = -Math.PI / 2;
  const fit = width > options.maxWidth ? options.maxWidth / width : 1;
  mesh.scale.set(fit, fit, 1);
  return mesh;
}
