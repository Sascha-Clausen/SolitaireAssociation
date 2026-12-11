import type { Mesh, Object3D } from 'three';
import { Vector3 } from 'three';
import type { CardId } from '@/domain/value-objects/card-id';
import { layoutBoard } from '@/presentation/board3d/board-layout';
import { createBoardScene } from '@/presentation/board3d/board-scene';
import { FLIGHT_MS, LANDING_MS, SHAKE_MS, STACK_STAGGER_MS } from '@/presentation/board3d/motion';
import { loadWordFont } from '@/presentation/board3d/word-mesh';
import { boardViewModel, card, column } from './board-fixtures';

const font = loadWordFont();
const base = boardViewModel();
const layout = layoutBoard(base, 390);
const region = { width: 390, height: 844 };

function makeScene() {
  const board = createBoardScene({ region, font });
  board.sync(layout, 0);
  return board;
}

const named = (root: Object3D, prefix: string) => {
  const found: Object3D[] = [];
  root.traverse((object) => {
    if (object.name.startsWith(prefix)) found.push(object);
  });
  return found;
};

const centreOf = (id: string, source = layout) => {
  const placement = source.cards.find((candidate) => candidate.card.id === id);
  if (!placement) throw new Error(id);
  const { rect } = placement;
  return new Vector3(
    rect.x + rect.width / 2 - region.width / 2,
    0,
    rect.y + rect.height / 2 - region.height / 2,
  );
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
    const board = createBoardScene({ region, font });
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
    const board = createBoardScene({ region, font });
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
});
