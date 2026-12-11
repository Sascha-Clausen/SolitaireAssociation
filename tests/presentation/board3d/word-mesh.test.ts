import { Box3 } from 'three';
import { createWordMesh, loadWordFont } from '@/presentation/board3d/word-mesh';

const font = loadWordFont();
const widthOf = (mesh: ReturnType<typeof createWordMesh>) => {
  const box = new Box3().setFromObject(mesh);
  return { width: box.max.x - box.min.x, centreX: (box.max.x + box.min.x) / 2 };
};

describe('createWordMesh', () => {
  it('draws a short word at the given size, centred', () => {
    const mesh = createWordMesh(font, 'Pear', { size: 16, maxWidth: 200 });
    const { width, centreX } = widthOf(mesh);
    expect(width).toBeGreaterThan(20);
    expect(width).toBeLessThan(200);
    expect(centreX).toBeCloseTo(0, 0);
  });

  it('shrinks a word too wide for its space to fit', () => {
    const mesh = createWordMesh(font, 'Extraordinarily', { size: 16, maxWidth: 60 });
    expect(widthOf(mesh).width).toBeLessThanOrEqual(60.01);
  });

  it('lies flat on the card face, readable from the camera', () => {
    const mesh = createWordMesh(font, 'Pear', { size: 16, maxWidth: 200 });
    const box = new Box3().setFromObject(mesh);
    expect(box.max.y - box.min.y).toBeLessThan(0.01);
    expect(box.max.z - box.min.z).toBeGreaterThan(5);
  });
});
