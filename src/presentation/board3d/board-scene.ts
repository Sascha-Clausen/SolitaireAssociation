import { Color, Group, Mesh, Scene, type Object3D } from 'three';
import type { CardId } from '@/domain/value-objects/card-id';
import type { Point, Rect } from '../drag/drop-zones';
import type { CardSize } from '../layout/card-layout';
import { ARENA, buildArena, disposeArena } from './arena';
import type { Size } from './board-camera';
import type { BoardLayout, CardPlacement } from './board-layout';
import {
  advanceCard,
  CARRY_HEIGHT,
  FACE_DOWN,
  flipOf,
  isSettled,
  place,
  SELECTED_LIFT,
  startFlight,
  tiltOf,
  type CardEntry,
} from './card-pose';
import { buildWords, releaseWordMeshesIn, visualKeyOf } from './card-face';
import {
  bodyMaterialOf,
  createCardKit,
  createCardMaterials,
  disposeCardKit,
  disposeCardMaterials,
  disposeMarkers,
  fillPlaces,
  LAYER_STEP,
  placesKeyOf,
  shellOf,
  THICKNESS,
  type CardKit,
} from './card-kit';
import { createSceneEffects } from './effects';
import { diffLayouts, joinTargetOf, type LayoutDiff } from './layout-diff';
import { STACK_STAGGER_MS, type Vec3 } from './motion';
import { createWordMeshCache, type Font } from './word-mesh';

export type BoardSceneOptions = {
  /** The board region the camera frames, in board points (`frameBoard`). */
  readonly region: Size;
  readonly font: Font;
  /** The small label above a category's name, in the player's language. */
  readonly categoryKicker: string;
};

export type BoardScene = {
  readonly scene: Scene;
  /** Shows a new layout: moved cards fly, new ones fly in, gone ones leave. */
  readonly sync: (layout: BoardLayout, now: number) => LayoutDiff;
  /** Lifts cards and holds the first one's centre over a table point; the rest follow. */
  readonly carry: (cardIds: readonly CardId[], point: Point, now: number) => void;
  /** Lets go of the carried cards: they fly to their place in the current layout. */
  readonly release: (now: number) => void;
  /** A category blast at a table point: confetti, a flash ring and a camera shake. */
  readonly burst: (point: Point, now: number) => void;
  /** Advances every animation to `now`; returns the camera shake offset in points. */
  readonly update: (now: number) => { readonly cameraOffset: { x: number; y: number } };
  /** True when nothing moves: no carry, flight, landing, flip, burst or fading dust. */
  readonly isIdle: () => boolean;
  readonly cardObject: (cardId: CardId) => Object3D | undefined;
  /** Frames a new region: the arena is rebuilt, and cards and flights keep going to the new centre. */
  readonly setRegion: (region: Size) => void;
  readonly dispose: () => void;
};
/** Cap frame delta so ease animations stay smooth after idle sleep or background resume. */
const MAX_FRAME_DT_MS = 50;

const centreOfRect = (rect: Rect): Point => ({
  x: rect.x + rect.width / 2,
  y: rect.y + rect.height / 2,
});

export function createBoardScene({
  region: initialRegion,
  font,
  categoryKicker,
}: BoardSceneOptions): BoardScene {
  let region = initialRegion;
  const scene = new Scene();
  scene.background = new Color(ARENA.background);
  let arena = buildArena(region);
  scene.add(arena);
  const materials = createCardMaterials();
  const wordMeshes = createWordMeshCache(font);
  const effects = createSceneEffects(scene);

  const entries = new Map<CardId, CardEntry>();
  let kit: CardKit | null = null;
  let layout: BoardLayout | null = null;
  const places = new Group();
  places.name = 'places';
  scene.add(places);
  let placesKey = '';
  let carried: { ids: readonly CardId[]; point: Point; at: number; tilt: Vec3 } | null = null;
  let lastNow = 0;
  /** True when the last frame left nothing moving, so the loop may have slept since. */
  let asleep = true;

  const toWorld = (point: Point, height: number): Vec3 => ({
    x: point.x - region.width / 2,
    y: height,
    z: point.y - region.height / 2,
  });
  const centreOf = (placement: CardPlacement): Point => centreOfRect(placement.rect);
  const restOf = (entry: CardEntry): Vec3 =>
    toWorld(
      centreOf(entry.placement),
      THICKNESS / 2 +
        entry.placement.layer * LAYER_STEP +
        (entry.placement.card.selected ? SELECTED_LIFT : 0),
    );

  const kitFor = (size: CardSize) => (kit ??= createCardKit(size));

  /**
   * A new card size: every card takes the new kit's shapes. Returns the old kit, to free once
   * nothing shows it any more.
   */
  function swapKit(size: CardSize): CardKit | null {
    const old = kit;
    if (old === null || (old.size.width === size.width && old.size.height === size.height)) {
      return null;
    }
    const parts = createCardKit(size);
    kit = parts;
    for (const entry of entries.values()) {
      const { object } = entry;
      (object.getObjectByName('body') as Mesh).geometry = parts.body;
      entry.ring.geometry = parts.ring;
      const [outline, back, backInner] = shellOf(parts, materials);
      for (const fresh of [outline, back, backInner]) {
        const stale = object.getObjectByName(fresh.name);
        if (stale) object.remove(stale);
        object.add(fresh);
      }
    }
    // The deck is built from the kit, so the places are rebuilt too.
    placesKey = '';
    return old;
  }

  function createEntry(placement: CardPlacement, size: CardSize): CardEntry {
    const parts = kitFor(size);
    const object = new Group();
    object.name = `card-${placement.card.id}`;
    const body = new Mesh(parts.body, bodyMaterialOf(placement, materials));
    body.name = 'body';
    const [outline, back, backInner] = shellOf(parts, materials);
    const ring = new Mesh(parts.ring, materials.ring);
    ring.name = 'selection-ring';
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -THICKNESS / 2 - 0.6;
    const words = new Group();
    words.name = 'face-text';
    words.position.y = THICKNESS / 2 + 0.3;
    object.add(outline, body, back, backInner, ring, words);
    scene.add(object);
    return {
      object,
      words,
      ring,
      placement,
      visualKey: '',
      flight: null,
      landing: null,
      flip: null,
      carried: null,
      leaving: false,
    };
  }

  function refresh(entry: CardEntry, placement: CardPlacement, size: CardSize): void {
    entry.placement = placement;
    const key = visualKeyOf(placement, size);
    if (key !== entry.visualKey) {
      entry.visualKey = key;
      buildWords(entry.words, placement, size, wordMeshes, categoryKicker);
      const body = entry.object.getObjectByName('body') as Mesh;
      body.material = bodyMaterialOf(placement, materials);
    }
    entry.ring.visible = placement.card.selected;
  }

  function removeEntry(id: CardId, entry: CardEntry): void {
    releaseWordMeshesIn(entry.words, wordMeshes);
    scene.remove(entry.object);
    entries.delete(id);
  }

  /** Shows the deck or marker on the draw pile and the markers on empty slots (§12.6). */
  function syncPlaces(next: BoardLayout): void {
    const key = placesKeyOf(next);
    if (key === placesKey) {
      return;
    }
    placesKey = key;
    fillPlaces(places, next, kitFor(next.cardSize), materials, toWorld);
  }

  function sync(next: BoardLayout, now: number): LayoutDiff {
    const diff = diffLayouts(layout, next);
    const size = next.cardSize;
    const retiredKit = swapKit(size);
    const moved = new Map(diff.moved.map((move) => [move.cardId, move.order]));
    const flipped = new Set(diff.flipped);
    const entered = new Set(diff.entered.map((placement) => placement.card.id));
    const drewFromDrawPile =
      layout !== null && next.drawPile.remainingCount < layout.drawPile.remainingCount;

    let joining = 0;
    for (const placement of diff.removed) {
      const entry = entries.get(placement.card.id);
      if (!entry) continue;
      const target = joinTargetOf(placement, diff.removed, layout, next);
      if (target === null) {
        removeEntry(placement.card.id, entry);
        continue;
      }
      // The word flies to the category's place as a plain card, without the selection ring.
      refresh(
        entry,
        {
          ...placement,
          card: { ...placement.card, selected: false },
          rect: target,
          hit: target,
          face: 'centre',
          layer: 0,
          pile: 'foundation',
        },
        next.cardSize,
      );
      entry.leaving = true;
      startFlight(entry, now + joining * STACK_STAGGER_MS);
      joining += 1;
    }

    for (const placement of next.cards) {
      const id = placement.card.id;
      const existing = entries.get(id);
      const entry = existing ?? createEntry(placement, size);
      if (!existing) entries.set(id, entry);
      // A card that comes back into the layout stays.
      entry.leaving = false;
      const wasFaceUp = existing?.placement.card.faceUp;
      refresh(entry, placement, size);
      const rest = restOf(entry);

      if (!existing) {
        if (drewFromDrawPile && entered.has(id) && placement.pile === 'waste') {
          place(entry, toWorld(centreOfRect(next.drawPile.rect), THICKNESS), FACE_DOWN);
          startFlight(entry, now);
        } else {
          place(entry, rest, flipOf(placement));
        }
      } else if (moved.has(id) && entry.carried === null) {
        startFlight(entry, now + (moved.get(id) ?? 0) * STACK_STAGGER_MS);
      } else if (flipped.has(id) || (wasFaceUp === false && placement.card.faceUp)) {
        entry.flip = { start: now, from: FACE_DOWN };
      }
    }

    syncPlaces(next);
    if (retiredKit !== null) disposeCardKit(retiredKit);
    layout = next;
    return diff;
  }

  function carry(cardIds: readonly CardId[], point: Point, now: number): void {
    const first = entries.get(cardIds[0]);
    if (first === undefined) {
      return;
    }
    if (carried === null || carried.ids[0] !== cardIds[0]) {
      // A stack still in hand from an earlier lift goes home first, or it keeps following the finger.
      if (carried !== null) release(now);
      const origin = centreOf(first.placement);
      cardIds.forEach((id, index) => {
        const entry = entries.get(id);
        if (!entry) return;
        const centre = centreOf(entry.placement);
        entry.carried = {
          offset: {
            x: centre.x - origin.x,
            y: CARRY_HEIGHT + index * LAYER_STEP,
            z: centre.y - origin.y,
          },
        };
        entry.flight = null;
        entry.landing = null;
      });
      carried = { ids: cardIds, point, at: now, tilt: { x: 0, y: 0, z: 0 } };
      return;
    }
    carried = {
      ids: cardIds,
      point,
      at: now,
      tilt: tiltOf(carried.point, point, now - carried.at),
    };
  }

  function release(now: number): void {
    if (carried === null) {
      return;
    }
    carried.ids.forEach((id, index) => {
      const entry = entries.get(id);
      if (!entry) return;
      entry.carried = null;
      startFlight(entry, now + index * STACK_STAGGER_MS);
    });
    carried = null;
  }

  function update(now: number) {
    // Only the first frame after a sleep spans the whole gap; a slow frame mid-motion keeps its step.
    const elapsed = Math.max(0, now - lastNow);
    const dt = asleep ? Math.min(MAX_FRAME_DT_MS, elapsed) : elapsed;
    lastNow = now;
    const hand = carried === null ? null : { point: toWorld(carried.point, 0), tilt: carried.tilt };
    for (const entry of entries.values()) {
      advanceCard(entry, restOf(entry), hand, now, dt, (rest) => effects.dustPuff(rest, now));
    }
    // A word that has landed on its category leaves the board.
    const landed = [...entries].filter(
      ([, entry]) => entry.leaving && entry.flight === null && entry.landing === null,
    );
    for (const [id, entry] of landed) {
      removeEntry(id, entry);
    }
    const cameraOffset = effects.update(now);
    asleep = isIdle();
    return { cameraOffset };
  }

  function isIdle(): boolean {
    if (carried !== null || !effects.isIdle()) {
      return false;
    }
    for (const entry of entries.values()) {
      if (!isSettled(entry, restOf(entry))) return false;
    }
    return true;
  }

  function setRegion(next: Size): void {
    // Effects in the air keep their place on the table: shift them by how far the centre moved.
    effects.shift((region.width - next.width) / 2, (region.height - next.height) / 2);
    region = next;
    scene.remove(arena);
    disposeArena(arena);
    arena.clear();
    arena = buildArena(region);
    scene.add(arena);
    // Places sit in region points, so rebuild them even when the layout itself is unchanged.
    placesKey = '';
    if (layout !== null) syncPlaces(layout);
  }

  return {
    scene,
    sync,
    carry,
    release,
    burst: (point, now) => effects.burst(toWorld(point, 8), now),
    update,
    isIdle,
    cardObject: (cardId) => entries.get(cardId)?.object,
    setRegion,
    dispose: () => {
      // Word shapes and card materials belong to this scene alone.
      for (const entry of entries.values()) {
        releaseWordMeshesIn(entry.words, wordMeshes);
      }
      disposeArena(arena);
      if (kit !== null) disposeCardKit(kit);
      disposeMarkers(places);
      wordMeshes.dispose();
      disposeCardMaterials(materials);
      effects.dispose();
      scene.clear();
      entries.clear();
    },
  };
}
