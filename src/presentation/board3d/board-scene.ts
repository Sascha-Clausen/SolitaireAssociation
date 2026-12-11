import {
  BackSide,
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshToonMaterial,
  PlaneGeometry,
  Path,
  RingGeometry,
  Scene,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  type BufferGeometry,
  type Material,
  type Object3D,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { CardId } from '@/domain/value-objects/card-id';
import type { Point, Rect } from '../drag/drop-zones';
import {
  stackCardStep,
  wasteStripFontSize,
  wasteStripWidth,
  wordCardFontSize,
  type CardSize,
} from '../layout/card-layout';
import { strings } from '../strings';
import { colors } from '../theme';
import type { Size } from './board-camera';
import type { BoardLayout, CardPlacement } from './board-layout';
import { diffLayouts, type LayoutDiff } from './layout-diff';
import {
  burstParticles,
  FLIGHT_MS,
  flightPose,
  LANDING_MS,
  landingScale,
  particlePosition,
  SHAKE_MS,
  shakeOffset,
  STACK_STAGGER_MS,
  type BurstParticle,
  type Vec3,
} from './motion';
import { createWordMeshCache, type Font, type WordMeshCache } from './word-mesh';

/** Card thickness and the gap between stacked cards, in board points. */
const THICKNESS = 5;
const LAYER_STEP = THICKNESS + 0.6;
/** How far a selected card rises, and how high a carried stack floats. */
const SELECTED_LIFT = 10;
const CARRY_HEIGHT = 46;
/** How far a carried card leans per point-per-millisecond of finger speed, and its limit. */
const TILT_PER_SPEED = 0.35;
const TILT_LIMIT = 0.45;
const FLIP_MS = 320;
/** A card this close to its resting pose counts as settled. */
const SETTLED_DISTANCE = 0.05;
const DUST_MS = 380;
const BURST_LIFETIME_MS = 1600;
const BURST_COUNT = 40;
const CONFETTI_COLORS = ['#FF4D6D', '#FFC93C', '#3DDC97', '#4CC9F0', '#B388FF', '#FF8C42'];

/** The cartoon palette of the toy-box arena. */
const ARENA = {
  background: '#FFE3B3',
  floor: '#F7C77E',
  mat: '#3DBE7A',
  walls: ['#FF5A5F', '#4C9AFF', '#FFC93C', '#3DDC97'],
  toys: ['#FF8C42', '#B388FF', '#4CC9F0', '#FF4D6D', '#3DDC97'],
  cannon: '#5B5F97',
  spotlight: '#FFF6C9',
};

export type BoardSceneOptions = {
  /** The board region the camera frames, in board points (`frameBoard`). */
  readonly region: Size;
  readonly font: Font;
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

type Flight = {
  readonly from: Vec3;
  readonly fromFlip: number;
  readonly start: number;
};

type CardEntry = {
  readonly object: Group;
  readonly words: Group;
  readonly ring: Mesh;
  placement: CardPlacement;
  visualKey: string;
  flight: Flight | null;
  landing: number | null;
  flip: { readonly start: number; readonly from: number } | null;
  carried: { readonly offset: Vec3 } | null;
  leaving: boolean;
};

type Particle = {
  readonly mesh: Mesh;
  origin: Vec3;
  readonly particle: BurstParticle;
  readonly start: number;
};

type Fader = {
  readonly mesh: Mesh;
  readonly start: number;
  readonly duration: number;
  readonly grow: number;
  readonly opacity: number;
};

const toon = (color: string) => new MeshToonMaterial({ color });

/** The toy-box arena for a region, as one group so a new region can replace it whole. */
function buildArena(region: Size): Group {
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
function disposeArena(group: Group): void {
  group.traverse((object) => {
    if (object instanceof Mesh) {
      object.geometry.dispose();
      (object.material as Material).dispose();
    }
  });
}

/** Frees a card kit's geometries; its materials are shared by every scene and stay. */
function disposeKit(parts: ReturnType<typeof cardKit>): void {
  parts.body.dispose();
  parts.back.dispose();
  parts.backInner.dispose();
  parts.ring.dispose();
}

/** Geometries and materials shared by every card of one size. */
function cardKit(size: CardSize) {
  const body = new RoundedBoxGeometry(size.width, THICKNESS, size.height, 2, THICKNESS / 2);
  return {
    size,
    body,
    back: new PlaneGeometry(size.width - 6, size.height - 6),
    backInner: new PlaneGeometry(size.width - 16, size.height - 16),
    ring: new PlaneGeometry(size.width + 10, size.height + 10),
  };
}

/** The card materials of one scene; the scene frees them when it is disposed. */
function createMaterials() {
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

type Materials = ReturnType<typeof createMaterials>;

/** A card's outline and patterned back, the parts every card shares whatever its face. */
function shellOf(parts: ReturnType<typeof cardKit>, materials: Materials): [Mesh, Mesh, Mesh] {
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

/** Cards stacked on a draw pile that has cards. */
const DECK_CARDS = 3;
/** The turn of a card lying back up, as opposed to face up (zero). */
const FACE_DOWN = Math.PI;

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
function markerGeometry(size: CardSize): ShapeGeometry {
  const outline = roundedRect(new Shape(), size.width, size.height, 10) as Shape;
  outline.holes.push(roundedRect(new Path(), size.width - 6, size.height - 6, 8));
  return new ShapeGeometry(outline);
}

/** A face-down card is blue all round, so its edge does not tell a category from a word. */
const bodyMaterialOf = ({ card }: CardPlacement, materials: Materials) => {
  if (!card.faceUp) return materials.back;
  return card.kind === 'category' ? materials.category : materials.word;
};

const visualKeyOf = (placement: CardPlacement, size: CardSize) => {
  const { card } = placement;
  const count = card.wordCount ? `${card.wordCount.current}/${card.wordCount.total}` : '';
  return [size.width, card.kind, card.label, card.faceUp, placement.face, count].join('|');
};

/** Releases the word shapes a group shows, nested groups included (the side strip turns one). */
function releaseWordMeshesIn(group: Object3D, words: WordMeshCache): void {
  group.traverse((object) => {
    if (object instanceof Mesh && object.name === 'word') words.release(object);
  });
}

/**
 * Replaces the words on a card face. The new words are made before the old ones are released, so
 * a word that stays keeps its shape instead of having it freed and made again.
 */
function buildWords(
  words: Group,
  placement: CardPlacement,
  size: CardSize,
  cache: WordMeshCache,
): void {
  const previous = [...words.children];
  words.clear();
  addFaceWords(words, placement, size, cache);
  for (const object of previous) releaseWordMeshesIn(object, cache);
}

/** Adds the words on a card face, as on the classic board (`docs/game-rules.md` §12.6). */
function addFaceWords(
  words: Group,
  placement: CardPlacement,
  size: CardSize,
  cache: WordMeshCache,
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
    add(
      strings.board.categoryKicker,
      Math.max(6, fontSize * 0.5),
      size.width - 12,
      -size.height * 0.28,
    );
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

const centreOfRect = (rect: Rect): Point => ({
  x: rect.x + rect.width / 2,
  y: rect.y + rect.height / 2,
});

/** The rect of a slot whose word count rose from `before` to `after`, or null when none rose. */
function risenSlotRect(before: BoardLayout | null, after: BoardLayout): Rect | null {
  if (before === null) return null;
  for (const slot of after.slots) {
    const previous = before.slots.find((candidate) => candidate.slotIndex === slot.slotIndex);
    if (previous !== undefined && slot.assignedCount > previous.assignedCount) return slot.rect;
  }
  return null;
}

/**
 * Where a removed card flies (`docs/game-rules.md` §12.6), or null when it simply leaves. A word
 * that completes its category flies to the category card the completion removes; a word that
 * joins an open category flies to that category's slot.
 */
function joinTargetOf(
  placement: CardPlacement,
  removed: readonly CardPlacement[],
  before: BoardLayout | null,
  after: BoardLayout,
): Rect | null {
  if (placement.card.kind !== 'word') return null;
  const completed = removed.find((candidate) => candidate.pile === 'foundation');
  return completed?.rect ?? risenSlotRect(before, after);
}

export function createBoardScene({ region: initialRegion, font }: BoardSceneOptions): BoardScene {
  let region = initialRegion;
  const scene = new Scene();
  scene.background = new Color(ARENA.background);
  let arena = buildArena(region);
  scene.add(arena);
  const materials = createMaterials();
  const wordMeshes = createWordMeshCache(font);

  const entries = new Map<CardId, CardEntry>();
  const particles: Particle[] = [];
  const faders: Fader[] = [];
  const confettiGeometry = new BoxGeometry(7, 1.2, 4.5);
  const confettiMaterials = CONFETTI_COLORS.map((color) => new MeshBasicMaterial({ color }));
  const dustGeometry = new IcosahedronGeometry(6, 0);
  const ringGeometry = new RingGeometry(10, 16, 32);
  let kit: ReturnType<typeof cardKit> | null = null;
  let layout: BoardLayout | null = null;
  const places = new Group();
  places.name = 'places';
  scene.add(places);
  let placesKey = '';
  let carried: { ids: readonly CardId[]; point: Point; at: number; tilt: Vec3 } | null = null;
  let shake: { start: number; seed: number } | null = null;
  let lastNow = 0;
  let burstSeed = 1;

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
  const flipOf = (placement: CardPlacement) => (placement.card.faceUp ? 0 : FACE_DOWN);

  const kitFor = (size: CardSize) => (kit ??= cardKit(size));

  /**
   * A new card size: every card takes the new kit's shapes. Returns the old kit, to free once
   * nothing shows it any more.
   */
  function swapKit(size: CardSize): ReturnType<typeof cardKit> | null {
    const old = kit;
    if (old === null || (old.size.width === size.width && old.size.height === size.height)) {
      return null;
    }
    const parts = cardKit(size);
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
      buildWords(entry.words, placement, size, wordMeshes);
      const body = entry.object.getObjectByName('body') as Mesh;
      body.material = bodyMaterialOf(placement, materials);
    }
    entry.ring.visible = placement.card.selected;
  }

  function place(entry: CardEntry, position: Vec3, flip: number): void {
    entry.object.position.set(position.x, position.y, position.z);
    entry.object.rotation.set(0, 0, flip);
  }

  function startFlight(entry: CardEntry, start: number, from?: Vec3, fromFlip?: number): void {
    const { position, rotation } = entry.object;
    entry.flight = {
      from: from ?? { x: position.x, y: position.y, z: position.z },
      fromFlip: fromFlip ?? rotation.z,
      start,
    };
    entry.landing = null;
    entry.flip = null;
  }

  function removeEntry(id: CardId, entry: CardEntry): void {
    releaseWordMeshesIn(entry.words, wordMeshes);
    scene.remove(entry.object);
    entries.delete(id);
  }

  function dustPuff(at: Vec3, now: number): void {
    for (let index = 0; index < 6; index += 1) {
      const angle = (index / 6) * Math.PI * 2;
      const mesh = new Mesh(
        dustGeometry,
        new MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.85 }),
      );
      mesh.name = 'dust';
      mesh.position.set(at.x + Math.cos(angle) * 30, 3, at.z + Math.sin(angle) * 36);
      scene.add(mesh);
      faders.push({ mesh, start: now, duration: DUST_MS, grow: 1.6, opacity: 0.85 });
    }
  }

  function marker(rect: Rect): Mesh {
    const mesh = new Mesh(markerGeometry(rect), materials.marker);
    mesh.name = 'place-marker';
    mesh.rotation.x = -Math.PI / 2;
    const at = toWorld(centreOfRect(rect), 0.5);
    mesh.position.set(at.x, at.y, at.z);
    return mesh;
  }

  function deck(rect: Rect, size: CardSize): Group {
    const parts = kitFor(size);
    const group = new Group();
    group.name = 'draw-pile-deck';
    const at = toWorld(centreOfRect(rect), 0);
    group.position.set(at.x, at.y, at.z);
    for (let index = 0; index < DECK_CARDS; index += 1) {
      const card = new Group();
      card.add(...shellOf(parts, materials), new Mesh(parts.body, materials.back));
      card.rotation.z = Math.PI;
      card.position.set(-index * 1.5, THICKNESS / 2 + index * LAYER_STEP, -index * 1.5);
      group.add(card);
    }
    return group;
  }

  /** Frees the marker outlines on the places group; the deck's parts belong to the card kit. */
  function disposeMarkers(): void {
    places.traverse((object) => {
      if (object instanceof Mesh && object.geometry instanceof ShapeGeometry) {
        object.geometry.dispose();
      }
    });
  }

  /** The deck or marker on the draw pile and the markers on empty slots (§12.6). */
  function syncPlaces(next: BoardLayout): void {
    const filled = next.cards.filter((placement) => placement.pile === 'foundation');
    const emptySlots = next.slots.filter(
      (slot) =>
        !filled.some(
          (placement) => placement.rect.x === slot.rect.x && placement.rect.y === slot.rect.y,
        ),
    );
    const hasDeck = next.drawPile.remainingCount > 0;
    const key = JSON.stringify([next.cardSize, next.drawPile.rect, hasDeck, emptySlots]);
    if (key === placesKey) {
      return;
    }
    placesKey = key;
    disposeMarkers();
    places.clear();
    places.add(hasDeck ? deck(next.drawPile.rect, next.cardSize) : marker(next.drawPile.rect));
    for (const slot of emptySlots) {
      places.add(marker(slot.rect));
    }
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
    if (retiredKit !== null) disposeKit(retiredKit);
    layout = next;
    return diff;
  }

  function carry(cardIds: readonly CardId[], point: Point, now: number): void {
    const first = entries.get(cardIds[0]);
    if (first === undefined) {
      return;
    }
    if (carried === null || carried.ids[0] !== cardIds[0]) {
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
    const elapsed = Math.max(1, now - carried.at);
    const clampTilt = (value: number) => Math.min(TILT_LIMIT, Math.max(-TILT_LIMIT, value));
    carried = {
      ids: cardIds,
      point,
      at: now,
      tilt: {
        x: clampTilt(((point.y - carried.point.y) / elapsed) * TILT_PER_SPEED),
        y: 0,
        z: clampTilt((-(point.x - carried.point.x) / elapsed) * TILT_PER_SPEED),
      },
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

  function burst(point: Point, now: number): void {
    const origin = toWorld(point, 8);
    burstSeed += 1;
    for (const particle of burstParticles(BURST_COUNT, burstSeed)) {
      const mesh = new Mesh(confettiGeometry, confettiMaterials[particle.colorIndex]);
      mesh.name = 'burst-confetti';
      mesh.position.set(origin.x, origin.y, origin.z);
      scene.add(mesh);
      particles.push({ mesh, origin, particle, start: now });
    }
    const flash = new Mesh(
      ringGeometry,
      new MeshBasicMaterial({ color: '#FFF3A0', transparent: true, opacity: 1, depthWrite: false }),
    );
    flash.name = 'burst-ring';
    flash.rotation.x = -Math.PI / 2;
    flash.position.set(origin.x, origin.y, origin.z);
    scene.add(flash);
    faders.push({ mesh: flash, start: now, duration: 450, grow: 9, opacity: 1 });
    shake = { start: now, seed: burstSeed };
  }

  function updateEntry(entry: CardEntry, now: number, dt: number): void {
    const rest = restOf(entry);
    const restFlip = flipOf(entry.placement);
    const { object } = entry;

    if (entry.carried !== null && carried !== null) {
      const target = toWorld(carried.point, 0);
      object.position.set(
        target.x + entry.carried.offset.x,
        entry.carried.offset.y,
        target.z + entry.carried.offset.z,
      );
      object.rotation.set(carried.tilt.x, 0, restFlip + carried.tilt.z);
      object.scale.set(1.04, 1.04, 1.04);
      return;
    }

    if (entry.flight !== null) {
      if (now < entry.flight.start) {
        return;
      }
      const t = (now - entry.flight.start) / FLIGHT_MS;
      if (t < 1) {
        const pose = flightPose(entry.flight.from, rest, t);
        const turn = pose.spin / (2 * Math.PI);
        object.position.set(pose.position.x, pose.position.y, pose.position.z);
        object.rotation.set(
          0,
          0,
          entry.flight.fromFlip + (restFlip + 2 * Math.PI - entry.flight.fromFlip) * turn,
        );
        object.scale.set(1, 1, 1);
        return;
      }
      entry.landing = entry.flight.start + FLIGHT_MS;
      entry.flight = null;
      place(entry, rest, restFlip);
      dustPuff(rest, now);
    }

    if (entry.landing !== null) {
      const t = (now - entry.landing) / LANDING_MS;
      const squash = landingScale(t);
      object.scale.set(squash.spread, squash.height, squash.spread);
      place(entry, rest, restFlip);
      if (t >= 1) {
        entry.landing = null;
        object.scale.set(1, 1, 1);
      }
      return;
    }

    if (entry.flip !== null) {
      const t = Math.min(1, (now - entry.flip.start) / FLIP_MS);
      object.position.set(rest.x, rest.y + 30 * Math.sin(Math.PI * t), rest.z);
      object.rotation.set(0, 0, entry.flip.from + (restFlip - entry.flip.from) * t);
      if (t >= 1) entry.flip = null;
      return;
    }

    // Idle: ease toward the resting pose, for a selection lift or a settled card.
    const ease = Math.min(1, dt / 90);
    object.position.set(
      object.position.x + (rest.x - object.position.x) * ease,
      object.position.y + (rest.y - object.position.y) * ease,
      object.position.z + (rest.z - object.position.z) * ease,
    );
    object.rotation.set(0, 0, restFlip);
    object.scale.set(1, 1, 1);
  }

  function update(now: number) {
    const dt = Math.max(0, now - lastNow);
    lastNow = now;
    for (const entry of entries.values()) {
      updateEntry(entry, now, dt);
    }
    // A word that has landed on its category leaves the board.
    const landed = [...entries].filter(
      ([, entry]) => entry.leaving && entry.flight === null && entry.landing === null,
    );
    for (const [id, entry] of landed) {
      removeEntry(id, entry);
    }

    for (let index = particles.length - 1; index >= 0; index -= 1) {
      const { mesh, origin, particle, start } = particles[index];
      const elapsed = now - start;
      if (elapsed >= BURST_LIFETIME_MS) {
        scene.remove(mesh);
        particles.splice(index, 1);
        continue;
      }
      const seconds = Math.max(0, elapsed) / 1000;
      const at = particlePosition(origin, particle, seconds);
      mesh.position.set(at.x, Math.max(1, at.y), at.z);
      mesh.rotation.set(seconds * particle.spin * 6, seconds * particle.spin * 4, 0);
    }

    for (let index = faders.length - 1; index >= 0; index -= 1) {
      const fader = faders[index];
      const t = (now - fader.start) / fader.duration;
      if (t >= 1) {
        scene.remove(fader.mesh);
        (fader.mesh.material as Material).dispose();
        faders.splice(index, 1);
        continue;
      }
      const scale = 1 + (fader.grow - 1) * Math.max(0, t);
      fader.mesh.scale.set(scale, scale, scale);
      (fader.mesh.material as MeshBasicMaterial).opacity = fader.opacity * (1 - Math.max(0, t));
    }

    let cameraOffset = { x: 0, y: 0 };
    if (shake !== null) {
      cameraOffset = shakeOffset((now - shake.start) / SHAKE_MS, shake.seed);
      if (now - shake.start >= SHAKE_MS) shake = null;
    }
    return { cameraOffset };
  }

  function isIdle(): boolean {
    if (carried !== null || shake !== null || particles.length > 0 || faders.length > 0) {
      return false;
    }
    for (const entry of entries.values()) {
      if (entry.leaving || entry.flight !== null || entry.landing !== null || entry.flip !== null) {
        return false;
      }
      // A selection lift or a settling card still eases toward its resting pose.
      const rest = restOf(entry);
      const at = entry.object.position;
      if (Math.hypot(at.x - rest.x, at.y - rest.y, at.z - rest.z) > SETTLED_DISTANCE) {
        return false;
      }
    }
    return true;
  }

  function setRegion(next: Size): void {
    // Effects in the air keep their place on the table: shift them by how far the centre moved.
    const dx = (region.width - next.width) / 2;
    const dz = (region.height - next.height) / 2;
    for (const item of particles) {
      item.origin = { x: item.origin.x + dx, y: item.origin.y, z: item.origin.z + dz };
    }
    for (const fader of faders) {
      fader.mesh.position.x += dx;
      fader.mesh.position.z += dz;
    }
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
    burst,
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
      if (kit !== null) disposeKit(kit);
      disposeMarkers();
      wordMeshes.dispose();
      Object.values(materials).forEach((material) => material.dispose());
      confettiGeometry.dispose();
      confettiMaterials.forEach((material) => material.dispose());
      dustGeometry.dispose();
      ringGeometry.dispose();
      for (const fader of faders) (fader.mesh.material as Material).dispose();
      scene.clear();
      entries.clear();
    },
  };
}
