import {
  BackSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Path,
  Shape,
  ShapeGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Rect } from '../drag/drop-zones';
import type { CardSize } from '../layout/card-layout';
import { colors } from '../theme';
import { toon } from './arena';
import type { BoardLayout, CardPlacement } from './board-layout';
import type { Vec3 } from './motion';

/** Card thickness and the gap between stacked cards, in board points. */
export const THICKNESS = 5;
export const LAYER_STEP = THICKNESS + 0.6;
/** Cards stacked on a draw pile that has cards. */
const DECK_CARDS = 3;

/** Geometries shared by every card of one size. */
export type CardKit = {
  readonly size: CardSize;
  readonly body: RoundedBoxGeometry;
  readonly back: PlaneGeometry;
  readonly backInner: PlaneGeometry;
  readonly ring: PlaneGeometry;
};

/** Geometries and materials shared by every card of one size. */
export function createCardKit(size: CardSize): CardKit {
  const body = new RoundedBoxGeometry(size.width, THICKNESS, size.height, 2, THICKNESS / 2);
  return {
    size,
    body,
    back: new PlaneGeometry(size.width - 6, size.height - 6),
    backInner: new PlaneGeometry(size.width - 16, size.height - 16),
    ring: new PlaneGeometry(size.width + 10, size.height + 10),
  };
}

/** Frees a card kit's geometries; the scene's materials are freed apart from them. */
export function disposeCardKit(kit: CardKit): void {
  kit.body.dispose();
  kit.back.dispose();
  kit.backInner.dispose();
  kit.ring.dispose();
}

/** The card materials of one scene; the scene frees them when it is disposed. */
export function createCardMaterials() {
  return {
    marker: new MeshBasicMaterial({
      color: '#FFFFFF',
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
    word: toon(colors.cardFace),
    category: toon(colors.categoryCard),
    back: toon(colors.cardBack),
    backInner: toon(colors.cardBackPattern),
    outline: new MeshBasicMaterial({ color: '#2A1E12', side: BackSide }),
    ring: new MeshBasicMaterial({ color: colors.gold }),
  };
}

export type CardMaterials = ReturnType<typeof createCardMaterials>;

export function disposeCardMaterials(materials: CardMaterials): void {
  Object.values(materials).forEach((material) => material.dispose());
}

/** A card's outline and patterned back, the parts every card shares whatever its face. */
export function shellOf(parts: CardKit, materials: CardMaterials): [Mesh, Mesh, Mesh] {
  const { size } = parts;
  const outline = new Mesh(parts.body, materials.outline);
  outline.name = 'outline';
  outline.scale.set(1 + 5 / size.width, 1.25, 1 + 5 / size.height);
  const back = new Mesh(parts.back, materials.back);
  back.name = 'back';
  back.rotation.x = Math.PI / 2;
  back.position.y = -THICKNESS / 2 - 0.2;
  const backInner = new Mesh(parts.backInner, materials.backInner);
  backInner.name = 'back-inner';
  backInner.rotation.x = Math.PI / 2;
  backInner.position.y = -THICKNESS / 2 - 0.4;
  return [outline, back, backInner];
}

function roundedRect(path: Path, width: number, height: number, radius: number): Path {
  const x = -width / 2;
  const y = -height / 2;
  path.moveTo(x + radius, y);
  path.lineTo(x + width - radius, y);
  path.quadraticCurveTo(x + width, y, x + width, y + radius);
  path.lineTo(x + width, y + height - radius);
  path.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  path.lineTo(x + radius, y + height);
  path.quadraticCurveTo(x, y + height, x, y + height - radius);
  path.lineTo(x, y + radius);
  path.quadraticCurveTo(x, y, x + radius, y);
  return path;
}

/** An outlined card shape lying on the table: the mark of an empty pile or slot. */
export function markerGeometry(size: CardSize): ShapeGeometry {
  const outline = roundedRect(new Shape(), size.width, size.height, 10) as Shape;
  outline.holes.push(roundedRect(new Path(), size.width - 6, size.height - 6, 8));
  return new ShapeGeometry(outline);
}

/** A face-down card is blue all round, so its edge does not tell a category from a word. */
export const bodyMaterialOf = ({ card }: CardPlacement, materials: CardMaterials) => {
  if (!card.faceUp) return materials.back;
  return card.kind === 'category' ? materials.category : materials.word;
};

/** A marker lying on the table where `rect` is, at table-centred position `at`. */
export function createMarkerMesh(
  rect: Rect,
  at: { readonly x: number; readonly y: number; readonly z: number },
  markerMaterial: CardMaterials['marker'],
): Mesh {
  const mesh = new Mesh(markerGeometry(rect), markerMaterial);
  mesh.name = 'place-marker';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(at.x, at.y, at.z);
  return mesh;
}

/** A few face-down cards stacked on the draw pile, at table-centred position `at`. */
export function createDeckGroup(
  kit: CardKit,
  materials: CardMaterials,
  at: { readonly x: number; readonly y: number; readonly z: number },
): Group {
  const group = new Group();
  group.name = 'draw-pile-deck';
  group.position.set(at.x, at.y, at.z);
  for (let index = 0; index < DECK_CARDS; index += 1) {
    const card = new Group();
    card.add(...shellOf(kit, materials), new Mesh(kit.body, materials.back));
    card.rotation.z = Math.PI;
    card.position.set(-index * 1.5, THICKNESS / 2 + index * LAYER_STEP, -index * 1.5);
    group.add(card);
  }
  return group;
}

/** The slots no card sits on: the places that show a marker. */
export function emptySlotsOf(layout: BoardLayout) {
  const filled = layout.cards.filter((placement) => placement.pile === 'foundation');
  return layout.slots.filter(
    (slot) =>
      !filled.some(
        (placement) => placement.rect.x === slot.rect.x && placement.rect.y === slot.rect.y,
      ),
  );
}

/**
 * A short key for what the places show: the card size, the draw pile's rect and whether it has a
 * deck, and which slots are empty (`slotIndex` and rect).
 */
export function placesKeyOf(layout: BoardLayout): string {
  const { cardSize, drawPile } = layout;
  const { rect } = drawPile;
  const slots = emptySlotsOf(layout)
    .map(
      (slot) =>
        `${slot.slotIndex}@${slot.rect.x},${slot.rect.y},${slot.rect.width},${slot.rect.height}`,
    )
    .join(';');
  const deck = drawPile.remainingCount > 0 ? 1 : 0;
  return `${cardSize.width}x${cardSize.height}|${deck}|${rect.x},${rect.y},${rect.width},${rect.height}|${slots}`;
}

/** Frees the marker outlines on the places group; the deck's parts belong to the card kit. */
export function disposeMarkers(places: Group): void {
  places.traverse((object) => {
    if (object instanceof Mesh && object.geometry instanceof ShapeGeometry) {
      object.geometry.dispose();
    }
  });
}

/** Replaces what `places` shows: a deck or marker on the draw pile, markers on empty slots. */
export function fillPlaces(
  places: Group,
  layout: BoardLayout,
  kit: CardKit,
  materials: CardMaterials,
  toWorld: (point: { x: number; y: number }, height: number) => Vec3,
): void {
  const centre = ({ x, y, width, height }: Rect) => ({ x: x + width / 2, y: y + height / 2 });
  const marker = (rect: Rect) =>
    createMarkerMesh(rect, toWorld(centre(rect), 0.5), materials.marker);
  disposeMarkers(places);
  places.clear();
  const draw = layout.drawPile.rect;
  places.add(
    layout.drawPile.remainingCount > 0
      ? createDeckGroup(kit, materials, toWorld(centre(draw), 0))
      : marker(draw),
  );
  for (const slot of emptySlotsOf(layout)) {
    places.add(marker(slot.rect));
  }
}
