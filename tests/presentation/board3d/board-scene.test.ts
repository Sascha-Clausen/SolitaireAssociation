import type { Mesh, Object3D, PlaneGeometry } from 'three';
import { Material, Vector3 } from 'three';
import type { CardId } from '@/domain/value-objects/card-id';
import { layoutBoard, type BoardLayout } from '@/presentation/board3d/board-layout';
import { createBoardScene } from '@/presentation/board3d/board-scene';
import { SELECTED_LIFT } from '@/presentation/board3d/card-pose';
import { FLIGHT_MS, LANDING_MS, SHAKE_MS, STACK_STAGGER_MS } from '@/presentation/board3d/motion';
import { loadWordFont } from '@/presentation/board3d/word-mesh';
import { activeSlot, boardViewModel, card, column, emptySlot, waste } from './board-fixtures';

const font = loadWordFont();
const base = boardViewModel();
const layout = layoutBoard(base, 390);
const region = { width: 390, height: 844 };

/** A scene that shows `shown` from the start. */
function sceneShowing(shown: BoardLayout) {
  const board = createBoardScene({ region, font, categoryKicker: 'CATEGORY' });
  board.sync(shown, 0);
  return board;
}

function makeScene() {
  return sceneShowing(layout);
}

const named = (root: Object3D, prefix: string) => {
  const found: Object3D[] = [];
  root.traverse((object) => {
    if (object.name.startsWith(prefix)) found.push(object);
  });
  return found;
};

/** A card's rect centre in a layout, in board points. */
const rectCentreOf = (id: string, source: BoardLayout = layout) => {
  const placement = source.cards.find((candidate) => candidate.card.id === id);
  if (!placement) throw new Error(id);
  const { rect } = placement;
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
};

const centreOf = (id: string, source: BoardLayout = layout) => {
  const centre = rectCentreOf(id, source);
  return new Vector3(centre.x - region.width / 2, 0, centre.y - region.height / 2);
};

const movedLayout = layoutBoard(
  boardViewModel({
    tableauColumns: [
      column(0, [card('down', { faceUp: false, label: '' })]),
      column(1, [card('hammer'), card('apple'), card('pear')]),
      base.tableauColumns[2],
      base.tableauColumns[3],
    ],
  }),
  390,
);

describe('createBoardScene', () => {
  it('builds a toy-box arena with lights around the board', () => {
    const { scene } = makeScene();
    expect(named(scene, 'arena-floor')).toHaveLength(1);
    expect(named(scene, 'arena-wall')).toHaveLength(4);
    expect(named(scene, 'toy-').length).toBeGreaterThanOrEqual(3);
    expect(named(scene, 'confetti-cannon')).toHaveLength(2);
    expect(named(scene, 'light-').length).toBeGreaterThanOrEqual(2);
  });

  it('puts one card object per placement at its rect centre on the table', () => {
    const board = makeScene();
    for (const placement of layout.cards) {
      const object = board.cardObject(placement.card.id);
      expect(object).toBeDefined();
      expect(object?.position.x).toBeCloseTo(centreOf(placement.card.id).x);
      expect(object?.position.z).toBeCloseTo(centreOf(placement.card.id).z);
    }
  });

  it('shows face-down cards back up, and words only on face-up cards', () => {
    const board = makeScene();
    expect(board.cardObject('down' as CardId)?.rotation.z).toBeCloseTo(Math.PI);
    expect(named(board.cardObject('down' as CardId) as Object3D, 'word')).toHaveLength(0);
    expect(named(board.cardObject('pear' as CardId) as Object3D, 'word').length).toBeGreaterThan(0);
    expect(named(board.cardObject('apple' as CardId) as Object3D, 'word').length).toBeGreaterThan(
      0,
    );
  });

  it('draws a face-down category card the same as a face-down word card', () => {
    const hidden = layoutBoard(
      boardViewModel({
        tableauColumns: [
          column(0, [card('down', { faceUp: false, label: '' })]),
          column(1, [card('secret', { faceUp: false, kind: 'category', label: '' })]),
          base.tableauColumns[2],
          base.tableauColumns[3],
        ],
      }),
      390,
    );
    const board = createBoardScene({ region, font, categoryKicker: 'CATEGORY' });
    board.sync(hidden, 0);
    const bodyOf = (id: string) =>
      (board.cardObject(id as CardId)?.getObjectByName('body') as Mesh).material;

    expect(bodyOf('secret')).toBe(bodyOf('down'));
  });

  it('shows a category card that turns face up in the category colour', () => {
    const hidden = layoutBoard(
      boardViewModel({
        tableauColumns: [
          base.tableauColumns[0],
          column(1, [card('secret', { faceUp: false, kind: 'category', label: '' })]),
          base.tableauColumns[2],
          base.tableauColumns[3],
        ],
      }),
      390,
    );
    const shown = layoutBoard(
      boardViewModel({
        tableauColumns: [
          base.tableauColumns[0],
          column(1, [card('secret', { kind: 'category', label: 'Tools' })]),
          base.tableauColumns[2],
          base.tableauColumns[3],
        ],
      }),
      390,
    );
    const board = createBoardScene({ region, font, categoryKicker: 'CATEGORY' });
    board.sync(hidden, 0);
    board.sync(shown, 10);
    const body = board.cardObject('secret' as CardId)?.getObjectByName('body') as Mesh;

    expect(body.material).toBe(
      (board.cardObject('fruit' as CardId)?.getObjectByName('body') as Mesh).material,
    );
  });

  it('shows a face-down deck on a draw pile that has cards', () => {
    const { scene } = makeScene();
    const deck = named(scene, 'draw-pile-deck');
    const { rect } = layout.drawPile;

    expect(deck).toHaveLength(1);
    expect(deck[0].position.x).toBeCloseTo(rect.x + rect.width / 2 - region.width / 2);
    expect(deck[0].position.z).toBeCloseTo(rect.y + rect.height / 2 - region.height / 2);
    expect(named(scene, 'place-marker')).toHaveLength(1);
  });

  it('marks each empty foundation slot at its place', () => {
    const { scene } = makeScene();
    const empty = layout.slots[1].rect;
    const markers = named(scene, 'place-marker');

    expect(markers).toHaveLength(1);
    expect(markers[0].position.x).toBeCloseTo(empty.x + empty.width / 2 - region.width / 2);
    expect(markers[0].position.z).toBeCloseTo(empty.y + empty.height / 2 - region.height / 2);
  });

  it('swaps the deck for a marker once the draw pile is empty, and back', () => {
    const board = makeScene();
    const emptied = layoutBoard(
      boardViewModel({ drawPile: { remainingCount: 0, canDraw: false, canRecycle: true } }),
      390,
    );
    board.sync(emptied, 10);
    expect(named(board.scene, 'draw-pile-deck')).toHaveLength(0);
    expect(named(board.scene, 'place-marker')).toHaveLength(2);

    board.sync(layout, 20);
    expect(named(board.scene, 'draw-pile-deck')).toHaveLength(1);
    expect(named(board.scene, 'place-marker')).toHaveLength(1);
  });

  it('raises the selected card and rings it in gold', () => {
    const board = makeScene();
    const restY = board.cardObject('pear' as CardId)?.position.y ?? 0;
    const selected = boardViewModel({
      tableauColumns: [
        column(0, [
          card('down', { faceUp: false, label: '' }),
          card('apple'),
          card('pear', { selected: true }),
        ]),
        ...base.tableauColumns.slice(1),
      ],
    });
    board.sync(layoutBoard(selected, 390), 10);
    board.update(10);
    const pear = board.cardObject('pear' as CardId) as Object3D;
    expect(pear.position.y).toBeGreaterThan(restY);
    expect(named(pear, 'selection-ring')[0].visible).toBe(true);
    expect(
      named(board.cardObject('apple' as CardId) as Object3D, 'selection-ring')[0].visible,
    ).toBe(false);
  });

  it('flies a moved card in an arc and lands it at its new place, stack cards one after another', () => {
    const board = makeScene();
    board.sync(movedLayout, 1000);

    board.update(1000 + FLIGHT_MS / 2);
    const apple = board.cardObject('apple' as CardId) as Object3D;
    expect(apple.position.y).toBeGreaterThan(30);

    board.update(1000 + FLIGHT_MS + STACK_STAGGER_MS / 2);
    expect(board.cardObject('pear' as CardId)?.position.y).toBeGreaterThan(0);

    board.update(1000 + FLIGHT_MS + STACK_STAGGER_MS + LANDING_MS + 50);
    expect(apple.position.x).toBeCloseTo(centreOf('apple', movedLayout).x);
    expect(apple.position.z).toBeCloseTo(centreOf('apple', movedLayout).z);
    expect(apple.scale.y).toBeCloseTo(1);
  });

  it('removes cards that left the board and reports them', () => {
    const board = makeScene();
    const next = layoutBoard(boardViewModel({ foundationSlots: [base.foundationSlots[1]] }), 390);
    const diff = board.sync(next, 50);
    expect(diff.removed.map((placement) => placement.card.id)).toEqual(['tools']);
    expect(board.cardObject('tools' as CardId)).toBeUndefined();
  });

  it('carries a lifted stack above the table and flies it home on release', () => {
    const board = makeScene();
    board.carry(['pear' as CardId], { x: 300, y: 500 }, 0);
    board.update(20);
    const pear = board.cardObject('pear' as CardId) as Object3D;
    expect(pear.position.y).toBeGreaterThan(20);
    expect(pear.position.x).toBeCloseTo(300 - region.width / 2);

    board.release(100);
    board.update(100 + FLIGHT_MS + LANDING_MS + 50);
    expect(pear.position.x).toBeCloseTo(centreOf('pear').x);
  });

  it('lets go of the stack it carried when a new stack is lifted, so only the new one follows the finger', () => {
    const board = makeScene();
    board.carry(['pear' as CardId], { x: 300, y: 500 }, 0);
    board.update(20);
    // The first stack is still in hand (its move had not reached the scene) when the next lift starts.
    board.carry(['apple' as CardId], { x: 100, y: 200 }, 100);
    board.carry(['apple' as CardId], { x: 120, y: 220 }, 120);
    board.update(100 + FLIGHT_MS + LANDING_MS + 400);

    const pear = board.cardObject('pear' as CardId) as Object3D;
    expect(pear.position.x).toBeCloseTo(centreOf('pear').x);
    const apple = board.cardObject('apple' as CardId) as Object3D;
    expect(pear.position.y).toBeLessThan(apple.position.y);
    expect(apple.position.x).toBeCloseTo(120 - region.width / 2);
  });

  it('bursts confetti that falls away, and shakes the camera for a moment', () => {
    const board = makeScene();
    board.burst({ x: 100, y: 200 }, 0);
    board.update(100);
    expect(named(board.scene, 'burst-').length).toBeGreaterThan(10);
    expect(
      Math.hypot(board.update(100).cameraOffset.x, board.update(100).cameraOffset.y),
    ).toBeGreaterThan(0);
    board.update(3000);
    expect(named(board.scene, 'burst-')).toHaveLength(0);
    expect(board.update(SHAKE_MS + 3000).cameraOffset).toEqual({ x: 0, y: 0 });
  });

  describe('waste cards', () => {
    const pileOf = (ids: readonly string[]) => ({
      cards: waste(ids),
      isEmpty: ids.length === 0,
      topCardId: (ids.at(-1) ?? null) as CardId | null,
    });
    const deckOf = (remainingCount: number) => ({
      remainingCount,
      canDraw: remainingCount > 0,
      canRecycle: false,
    });
    /** A layout whose waste shows the given cards, oldest first, as the selector does. */
    const layoutWith = (drawCount: number, wasteIds: readonly string[]) =>
      layoutBoard(
        boardViewModel({ drawPile: deckOf(drawCount), wastePile: pileOf(wasteIds) }),
        390,
      );

    /** A scene that shows `before`, then shows `after` a moment later. */
    const syncFrom = (before: BoardLayout, after: BoardLayout) => {
      const board = sceneShowing(before);
      board.sync(after, 10);
      return board;
    };

    it('places a waste card at rest when it comes back into view', () => {
      // The view shows the newest three waste cards. Playing w4 brings w1 back into view.
      const before = layoutWith(2, ['w2', 'w3', 'w4']);
      const after = layoutWith(2, ['w1', 'w2', 'w3']);
      const board = syncFrom(before, after);

      const returning = board.cardObject('w1' as CardId) as Object3D;
      expect(returning.position.x).toBeCloseTo(centreOf('w1', after).x);
      expect(returning.position.z).toBeCloseTo(centreOf('w1', after).z);
    });

    it('starts a card drawn from the draw pile at the deck', () => {
      const before = layoutWith(2, ['w1', 'w2']);
      const after = layoutWith(1, ['w1', 'w2', 'w3']);
      const board = syncFrom(before, after);

      const drawn = board.cardObject('w3' as CardId) as Object3D;
      const { rect } = after.drawPile;
      expect(drawn.position.x).toBeCloseTo(rect.x + rect.width / 2 - region.width / 2);
      expect(drawn.position.z).toBeCloseTo(rect.y + rect.height / 2 - region.height / 2);
    });
  });

  describe('words that join a category', () => {
    const withCount = (assignedCount: number) => ({
      ...activeSlot(0, 'tools', 'Tools'),
      assignedCount,
    });
    /** A foundation slot's centre in world coordinates, from the slot rects of a layout. */
    const slotCentreOf = (source: BoardLayout, slotIndex: number) => {
      const { rect } = source.slots[slotIndex];
      return new Vector3(
        rect.x + rect.width / 2 - region.width / 2,
        0,
        rect.y + rect.height / 2 - region.height / 2,
      );
    };

    it('flies a word that joins an open category to its slot, then removes it', () => {
      const before = layoutBoard(
        boardViewModel({
          tableauColumns: [column(0, [card('apple')]), ...base.tableauColumns.slice(1)],
          foundationSlots: [withCount(1), base.foundationSlots[1]],
        }),
        390,
      );
      const after = layoutBoard(
        boardViewModel({
          tableauColumns: [column(0, []), ...base.tableauColumns.slice(1)],
          foundationSlots: [withCount(2), base.foundationSlots[1]],
        }),
        390,
      );
      const board = sceneShowing(before);
      const apple = board.cardObject('apple' as CardId) as Object3D;
      board.sync(after, 1000);
      expect(board.cardObject('apple' as CardId)).toBeDefined();

      const target = slotCentreOf(after, 0);
      board.update(1000 + FLIGHT_MS + LANDING_MS + 50);
      expect(apple.position.x).toBeCloseTo(target.x);
      expect(apple.position.z).toBeCloseTo(target.z);
      expect(board.cardObject('apple' as CardId)).toBeUndefined();
    });

    it('flies a completing word to the slot the completed category frees', () => {
      const before = layoutBoard(
        boardViewModel({
          tableauColumns: [column(0, [card('apple')]), ...base.tableauColumns.slice(1)],
          foundationSlots: [withCount(3), base.foundationSlots[1]],
        }),
        390,
      );
      const after = layoutBoard(
        boardViewModel({
          tableauColumns: [column(0, []), ...base.tableauColumns.slice(1)],
          foundationSlots: [emptySlot(0), base.foundationSlots[1]],
        }),
        390,
      );
      const board = sceneShowing(before);
      const apple = board.cardObject('apple' as CardId) as Object3D;
      const diff = board.sync(after, 1000);
      expect(diff.removed.map((placement) => placement.card.id)).toContain('tools');
      expect(board.cardObject('tools' as CardId)).toBeUndefined();
      expect(board.cardObject('apple' as CardId)).toBeDefined();

      const target = centreOf('tools', before);
      board.update(1000 + FLIGHT_MS + LANDING_MS + 50);
      expect(apple.position.x).toBeCloseTo(target.x);
      expect(apple.position.z).toBeCloseTo(target.z);
      expect(board.cardObject('apple' as CardId)).toBeUndefined();
    });

    it('words that join together leave one after another', () => {
      const before = layoutBoard(
        boardViewModel({
          tableauColumns: [
            column(0, [card('apple'), card('pear')]),
            ...base.tableauColumns.slice(1),
          ],
          foundationSlots: [withCount(1), base.foundationSlots[1]],
        }),
        390,
      );
      const after = layoutBoard(
        boardViewModel({
          tableauColumns: [column(0, []), ...base.tableauColumns.slice(1)],
          foundationSlots: [withCount(3), base.foundationSlots[1]],
        }),
        390,
      );
      const board = sceneShowing(before);
      const pear = board.cardObject('pear' as CardId) as Object3D;
      const pearAt = { x: pear.position.x, z: pear.position.z };
      board.sync(after, 1000);
      expect(board.cardObject('apple' as CardId)).toBeDefined();
      expect(board.cardObject('pear' as CardId)).toBeDefined();

      board.update(1000 + STACK_STAGGER_MS / 2);
      expect(pear.position.x).toBeCloseTo(pearAt.x);
      expect(pear.position.z).toBeCloseTo(pearAt.z);

      board.update(1000 + FLIGHT_MS + LANDING_MS + STACK_STAGGER_MS + 50);
      expect(board.cardObject('apple' as CardId)).toBeUndefined();
      expect(board.cardObject('pear' as CardId)).toBeUndefined();
    });
  });

  describe('region changes', () => {
    const tall = { width: 390, height: 1000 };
    const floorSize = (object: Object3D) => ((object as Mesh).geometry as PlaneGeometry).parameters;

    it('keeps the flying card and lands it at the centre of the new region', () => {
      const board = makeScene();
      board.sync(movedLayout, 1000);
      const apple = board.cardObject('apple' as CardId) as Object3D;
      board.update(1000 + FLIGHT_MS / 2);

      board.setRegion(tall);
      expect(board.cardObject('apple' as CardId)).toBe(apple);

      board.update(1000 + FLIGHT_MS + LANDING_MS + 50);
      const centre = rectCentreOf('apple', movedLayout);
      expect(apple.position.x).toBeCloseTo(centre.x - tall.width / 2);
      expect(apple.position.z).toBeCloseTo(centre.y - tall.height / 2);
    });

    it('keeps confetti in the air at its place on the table', () => {
      const board = makeScene();
      board.burst({ x: 100, y: 200 }, 0);
      board.update(200);
      const piece = named(board.scene, 'burst-confetti')[0];
      const before = piece.position.clone();

      board.setRegion(tall);
      board.update(200);

      expect(piece.position.x).toBeCloseTo(before.x - (tall.width - region.width) / 2);
      expect(piece.position.z).toBeCloseTo(before.z - (tall.height - region.height) / 2);
    });

    it('replaces the old arena with one built for the new region', () => {
      const board = makeScene();
      const [oldFloor] = named(board.scene, 'arena-floor');

      board.setRegion(tall);

      const floors = named(board.scene, 'arena-floor');
      expect(floors).toHaveLength(1);
      expect(oldFloor.parent).toBeNull();
      const built = createBoardScene({ region: tall, font, categoryKicker: 'CATEGORY' });
      expect(floorSize(floors[0])).toEqual(floorSize(named(built.scene, 'arena-floor')[0]));
    });

    it('moves cards at rest to the place they hold in the new region', () => {
      const board = makeScene();
      board.setRegion(tall);
      for (let t = 16; t <= 1000; t += 16) {
        board.update(t);
      }

      const pear = board.cardObject('pear' as CardId) as Object3D;
      const centre = rectCentreOf('pear', layout);
      expect(pear.position.x).toBeCloseTo(centre.x - tall.width / 2);
      expect(pear.position.z).toBeCloseTo(centre.y - tall.height / 2);
    });
  });

  describe('card size changes', () => {
    const narrow = layoutBoard(base, 320);

    it('reshapes the cards it shows to the new size and frees the old shapes', () => {
      expect(narrow.cardSize).not.toEqual(layout.cardSize);
      const board = makeScene();
      const apple = board.cardObject('apple' as CardId) as Object3D;
      const oldBody = (apple.getObjectByName('body') as Mesh).geometry;
      const dispose = jest.spyOn(oldBody, 'dispose');

      board.sync(narrow, 1000);

      const body = (apple.getObjectByName('body') as Mesh).geometry;
      body.computeBoundingBox();
      const box = body.boundingBox!;
      expect(box.max.x - box.min.x).toBeCloseTo(narrow.cardSize.width);
      expect(box.max.z - box.min.z).toBeCloseTo(narrow.cardSize.height);
      expect((apple.getObjectByName('outline') as Mesh).geometry).toBe(body);
      expect(named(apple, 'outline')).toHaveLength(1);
      expect(dispose).toHaveBeenCalled();
      dispose.mockRestore();
    });
  });

  describe('freeing GPU objects', () => {
    // Word shapes are shared by every scene, and earlier tests never dispose theirs. A word that
    // no other test shows keeps its use count at what this test makes.
    const quince = layoutBoard(
      boardViewModel({
        tableauColumns: [column(0, [card('quince')]), ...base.tableauColumns.slice(1)],
      }),
      390,
    );

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('frees the shape of a word when the scene is disposed', () => {
      const board = sceneShowing(quince);
      const word = named(board.cardObject('quince' as CardId) as Object3D, 'word')[0] as Mesh;
      const dispose = jest.spyOn(word.geometry, 'dispose');

      board.dispose();

      expect(dispose).toHaveBeenCalled();
    });

    it('shares no word shape with another scene', () => {
      const first = sceneShowing(quince);
      const second = sceneShowing(quince);
      const firstWord = named(first.cardObject('quince' as CardId) as Object3D, 'word')[0] as Mesh;
      const secondWord = named(
        second.cardObject('quince' as CardId) as Object3D,
        'word',
      )[0] as Mesh;
      const dispose = jest.spyOn(secondWord.geometry, 'dispose');

      expect(secondWord.geometry).not.toBe(firstWord.geometry);
      first.dispose();
      expect(dispose).not.toHaveBeenCalled();

      second.dispose();
      expect(dispose).toHaveBeenCalled();
    });

    it('shares no card material with another scene', () => {
      const first = makeScene();
      const second = makeScene();
      const materialOf = (board: ReturnType<typeof makeScene>) =>
        (board.cardObject('pear' as CardId)?.getObjectByName('outline') as Mesh).material;
      const dispose = jest.spyOn(materialOf(second) as Material, 'dispose');

      expect(materialOf(second)).not.toBe(materialOf(first));
      first.dispose();
      expect(dispose).not.toHaveBeenCalled();

      second.dispose();
      expect(dispose).toHaveBeenCalled();
    });

    it('frees the place marker material when the scene is disposed', () => {
      const board = makeScene();
      const marker = named(board.scene, 'place-marker')[0] as Mesh;
      const dispose = jest.spyOn(marker.material as Material, 'dispose');

      board.dispose();

      expect(dispose).toHaveBeenCalled();
    });

    it('disposes the arena materials when the scene is disposed', () => {
      const board = makeScene();
      const materialDispose = jest.spyOn(Material.prototype, 'dispose');

      board.dispose();

      expect(materialDispose).toHaveBeenCalled();
    });

    it('frees the shape of a word that has left the board, once it has landed', () => {
      // The base foundation slot already holds one word; the word joining it makes two.
      const joined = layoutBoard(
        boardViewModel({
          tableauColumns: [column(0, []), ...base.tableauColumns.slice(1)],
          foundationSlots: [{ ...activeSlot(0, 'tools', 'Tools'), assignedCount: 2 }, emptySlot(1)],
        }),
        390,
      );
      const board = sceneShowing(quince);
      const word = named(board.cardObject('quince' as CardId) as Object3D, 'word')[0] as Mesh;
      const dispose = jest.spyOn(word.geometry, 'dispose');

      board.sync(joined, 1000);
      board.update(1000 + FLIGHT_MS + LANDING_MS + 50);

      expect(board.cardObject('quince' as CardId)).toBeUndefined();
      expect(dispose).toHaveBeenCalled();
    });
  });

  describe('isIdle', () => {
    it('is idle once the cards have settled', () => {
      const board = makeScene();
      board.update(16);

      expect(board.isIdle()).toBe(true);
    });

    it('is busy while a card is carried, flying or landing', () => {
      const board = makeScene();
      board.update(0);

      board.carry(['pear' as CardId], { x: 300, y: 500 }, 0);
      board.update(16);
      expect(board.isIdle()).toBe(false);

      board.release(100);
      board.update(100 + FLIGHT_MS / 2);
      expect(board.isIdle()).toBe(false);

      board.update(100 + FLIGHT_MS + 10);
      expect(board.isIdle()).toBe(false);

      board.update(100 + FLIGHT_MS + LANDING_MS + 50);
      board.update(100 + FLIGHT_MS + LANDING_MS + 600);
      expect(board.isIdle()).toBe(true);
    });

    it('is busy through a burst and idle after its effects fade', () => {
      const board = makeScene();
      board.update(0);

      board.burst({ x: 100, y: 100 }, 0);
      board.update(10);
      expect(board.isIdle()).toBe(false);

      board.update(5000);
      expect(board.isIdle()).toBe(true);
    });

    it('eases a selection lift smoothly after a long idle gap instead of snapping', () => {
      const board = makeScene();
      board.update(0);
      const pear = board.cardObject('pear' as CardId) as Object3D;
      const restY = pear.position.y;
      const selected = boardViewModel({
        tableauColumns: [
          column(0, [
            card('down', { faceUp: false, label: '' }),
            card('apple'),
            card('pear', { selected: true }),
          ]),
          ...base.tableauColumns.slice(1),
        ],
      });

      board.sync(layoutBoard(selected, 390), 5000);
      board.update(5000);

      expect(pear.position.y).toBeGreaterThan(restY);
      expect(pear.position.y).toBeLessThan(restY + SELECTED_LIFT);
      expect(board.isIdle()).toBe(false);

      for (let t = 5016; t <= 6000; t += 16) {
        board.update(t);
      }

      expect(pear.position.y).toBeCloseTo(restY + SELECTED_LIFT);
      expect(board.isIdle()).toBe(true);
    });

    it('caps the frame step only after a sleep, so a slow frame mid-motion keeps its real step', () => {
      const board = makeScene();
      board.update(0);
      const pear = board.cardObject('pear' as CardId) as Object3D;
      const restY = pear.position.y;
      const selected = boardViewModel({
        tableauColumns: [
          column(0, [
            card('down', { faceUp: false, label: '' }),
            card('apple'),
            card('pear', { selected: true }),
          ]),
          ...base.tableauColumns.slice(1),
        ],
      });
      board.sync(layoutBoard(selected, 390), 5000);
      board.update(5000);
      expect(pear.position.y).toBeLessThan(restY + SELECTED_LIFT);

      // 200 ms with no frame, in the middle of the motion: the whole step counts.
      board.update(5200);

      expect(pear.position.y).toBeCloseTo(restY + SELECTED_LIFT);
    });
  });
});
