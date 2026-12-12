import { Box3, type Mesh } from 'three';
import {
  createWordMeshCache,
  loadWordFont,
  type WordMeshCache,
} from '@/presentation/board3d/word-mesh';

const font = loadWordFont();
const widthOf = (mesh: Mesh) => {
  const box = new Box3().setFromObject(mesh);
  return { width: box.max.x - box.min.x, centreX: (box.max.x + box.min.x) / 2 };
};

describe('word mesh cache: create', () => {
  let words: WordMeshCache;
  beforeEach(() => {
    words = createWordMeshCache(font);
  });
  afterEach(() => words.dispose());

  it('draws a short word at the given size, centred', () => {
    const mesh = words.create('Pear', { size: 16, maxWidth: 200 });
    const { width, centreX } = widthOf(mesh);
    expect(width).toBeGreaterThan(20);
    expect(width).toBeLessThan(200);
    expect(centreX).toBeCloseTo(0, 0);
  });

  it('shrinks a word too wide for its space to fit', () => {
    const mesh = words.create('Extraordinarily', { size: 16, maxWidth: 60 });
    expect(widthOf(mesh).width).toBeLessThanOrEqual(60.01);
  });

  it('lies flat on the card face, readable from the camera', () => {
    const mesh = words.create('Pear', { size: 16, maxWidth: 200 });
    const box = new Box3().setFromObject(mesh);
    expect(box.max.y - box.min.y).toBeLessThan(0.01);
    expect(box.max.z - box.min.z).toBeGreaterThan(5);
  });
});

describe('word mesh cache: release and dispose', () => {
  let words: WordMeshCache;
  beforeEach(() => {
    words = createWordMeshCache(font);
  });
  afterEach(() => words.dispose());

  it('frees a word shape once the last mesh that shows it is released', () => {
    const first = words.create('Quince', { size: 16, maxWidth: 200 });
    const second = words.create('Quince', { size: 16, maxWidth: 200 });
    const dispose = jest.spyOn(first.geometry, 'dispose');

    words.release(first);
    expect(dispose).not.toHaveBeenCalled();

    words.release(second);
    expect(dispose).toHaveBeenCalledTimes(1);
    dispose.mockRestore();
  });

  it('makes a new shape for a word after its shape was freed', () => {
    const first = words.create('Quince', { size: 16, maxWidth: 200 });
    const freed = first.geometry;
    words.release(first);

    const next = words.create('Quince', { size: 16, maxWidth: 200 });
    expect(next.geometry).not.toBe(freed);
  });
});

describe('word mesh cache: scope', () => {
  it('shares no shape or colour with another cache', () => {
    const one = createWordMeshCache(font);
    const two = createWordMeshCache(font);
    const first = one.create('Pear', { size: 16, maxWidth: 200 });
    const second = two.create('Pear', { size: 16, maxWidth: 200 });

    expect(second.geometry).not.toBe(first.geometry);
    expect(second.material).not.toBe(first.material);
    one.dispose();
    two.dispose();
  });

  it('frees every shape and colour it still holds when disposed', () => {
    const words = createWordMeshCache(font);
    const mesh = words.create('Pear', { size: 16, maxWidth: 200 });
    const geometry = jest.spyOn(mesh.geometry, 'dispose');
    const material = jest.spyOn(mesh.material as { dispose: () => void }, 'dispose');

    words.dispose();

    expect(geometry).toHaveBeenCalledTimes(1);
    expect(material).toHaveBeenCalledTimes(1);
  });
});
