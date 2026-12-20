import { Group, Mesh, type Object3D } from 'three';
import {
  stackCardStep,
  wasteStripFontSize,
  wasteStripWidth,
  wordCardFontSize,
  type CardSize,
} from '../layout/card-layout';
import type { CardPlacement } from './board-layout';
import type { WordMeshCache } from './word-mesh';

export const visualKeyOf = (placement: CardPlacement, size: CardSize) => {
  const { card } = placement;
  const count = card.wordCount ? `${card.wordCount.current}/${card.wordCount.total}` : '';
  return [size.width, card.kind, card.label, card.faceUp, placement.face, count].join('|');
};

/** Releases the word shapes a group shows, nested groups included (the side strip turns one). */
export function releaseWordMeshesIn(group: Object3D, words: WordMeshCache): void {
  group.traverse((object) => {
    if (object instanceof Mesh && object.name === 'word') words.release(object);
  });
}

/**
 * Replaces the words on a card face; a category card shows `categoryKicker` (the CATEGORY label in
 * the player's language). The new words are made before the old ones are released, so
 * a word that stays keeps its shape instead of having it freed and made again.
 */
export function buildWords(
  words: Group,
  placement: CardPlacement,
  size: CardSize,
  cache: WordMeshCache,
  categoryKicker: string,
): void {
  const previous = [...words.children];
  words.clear();
  addFaceWords(words, placement, size, cache, categoryKicker);
  for (const object of previous) releaseWordMeshesIn(object, cache);
}

/** Adds the words on a card face, as on the classic board (`docs/game-rules.md` §12.6). */
function addFaceWords(
  words: Group,
  placement: CardPlacement,
  size: CardSize,
  cache: WordMeshCache,
  categoryKicker: string,
): void {
  const { card, face } = placement;
  if (face === 'none') {
    return;
  }
  const fontSize = wordCardFontSize(size.width);
  const add = (text: string, letter: number, maxWidth: number, z: number) => {
    const mesh = cache.create(text, { size: letter, maxWidth });
    mesh.position.z = z;
    words.add(mesh);
    return mesh;
  };

  if (face === 'topStrip') {
    const strip = stackCardStep(size.width);
    add(card.label, fontSize, size.width - 8, -size.height / 2 + strip / 2);
    return;
  }
  if (face === 'sideStrip') {
    const stripWidth = wasteStripWidth(size.width);
    const turn = new Group();
    turn.rotation.y = -Math.PI / 2;
    turn.position.x = size.width / 2 - stripWidth / 2;
    const mesh = cache.create(card.label, {
      size: wasteStripFontSize(stripWidth),
      maxWidth: size.height - 10,
    });
    turn.add(mesh);
    words.add(turn);
    return;
  }
  if (card.kind === 'category') {
    add(categoryKicker, Math.max(6, fontSize * 0.5), size.width - 12, -size.height * 0.28);
    add(card.label, fontSize, size.width - 10, 0);
    if (card.wordCount) {
      add(
        `${card.wordCount.current} / ${card.wordCount.total}`,
        fontSize * 0.8,
        size.width - 16,
        size.height * 0.3,
      );
    }
    return;
  }
  add(card.label, fontSize, size.width - 10, 0);
}
