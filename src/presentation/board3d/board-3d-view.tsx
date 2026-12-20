import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  usePanGesture,
  useTapGesture,
} from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import type { CardId } from '@/domain/value-objects/card-id';
import type { CategoryCelebrationViewModel } from '../components/category-celebration';
import { DEFAULT_DRAG_CONFIG, type DragConfig } from '../drag/drag-config';
import { findDropTarget, type Point } from '../drag/drop-zones';
import { aimDrop } from '../drag/throw-aim';
import type { DropResult } from '../hooks/use-game';
import type { Destination } from '../models/destination';
import type { GameViewModel } from '../selectors/game-view-model';
import { devStrings } from '../i18n/dev-strings';
import { useStrings } from '../i18n/strings-context';
import { colors, radii, spacing } from '../theme';
import {
  frameBoard,
  screenToBoard,
  withCameraShake,
  type BoardView,
  type Size,
} from './board-camera';
import { layoutBoard, type BoardLayout } from './board-layout';
import { createBoardScene, type BoardScene } from './board-scene';
import { createGLRenderer, type GLRenderer } from './gl-renderer';
import { dropZonesOf, hitTest } from './hit-test';
import { loadWordFont, type Font } from './word-mesh';

export type Board3DViewProps = {
  readonly viewModel: GameViewModel;
  readonly celebration?: CategoryCelebrationViewModel | null;
  readonly dragMinDistance: number;
  /** Throw speed, aim cone and near-miss reach; `help` off lands only under the finger. */
  readonly dragConfig?: DragConfig;
  /** True while a menu, dialog or end overlay is open: nothing can be lifted. */
  readonly dragBlocked: boolean;
  /** A drag in progress is cancelled when this changes (a new level, a restart). */
  readonly dragResetKey?: string;
  /** Shows the frame-rate counter and keeps the render loop ticking (development tools). */
  readonly showFps?: boolean;
  readonly onDraggingChange?: (dragging: boolean) => void;
  readonly onCardPress?: (cardId: CardId) => void;
  readonly onColumnPress?: (columnIndex: number) => void;
  readonly onFoundationSlotPress?: (slotIndex: number) => void;
  readonly onDraw?: () => void;
  readonly onRecycle?: () => void;
  readonly onCardDragStart?: (cardId: CardId) => readonly CardId[] | null;
  readonly onCardDrop?: (destination: Destination | null) => Promise<DropResult>;
  readonly onCardDragCancel?: () => void;
  /** Called once when the GL setup fails; the board then shows nothing in its place. */
  readonly onUnavailable?: () => void;
};

type Drag = {
  readonly cardIds: readonly CardId[];
  /** From the touch to the grabbed card's centre, in board points. */
  readonly offset: Point;
  /** The column or slot the cards were lifted from, or `null` (the waste). */
  readonly source: Destination | null;
};

let sharedFont: Font | null = null;
const wordFont = () => (sharedFont ??= loadWordFont());

const now = () => globalThis.performance?.now() ?? Date.now();

/**
 * The 3D board (`docs/game-rules.md` §12.6): a Three.js scene on a GLView, with a tap and a pan
 * gesture that build the same calls as the classic board. Hit-testing uses the flat layout, so it
 * works the same with or without a GL context.
 */
export function Board3DView({
  viewModel,
  celebration = null,
  dragMinDistance,
  dragConfig = DEFAULT_DRAG_CONFIG,
  dragBlocked,
  dragResetKey,
  showFps = false,
  onDraggingChange,
  onCardPress,
  onColumnPress,
  onFoundationSlotPress,
  onDraw,
  onRecycle,
  onCardDragStart,
  onCardDrop,
  onCardDragCancel,
  onUnavailable,
}: Board3DViewProps) {
  const strings = useStrings();
  const [viewport, setViewport] = useState<Size | null>(null);
  const [fps, setFps] = useState(0);
  const layout = useMemo(
    () => (viewport === null ? null : layoutBoard(viewModel, viewport.width)),
    [viewModel, viewport],
  );
  const layoutHeight = layout?.height ?? 0;
  const view = useMemo(
    () =>
      viewport === null
        ? null
        : frameBoard(viewport, { width: viewport.width, height: layoutHeight }),
    [viewport, layoutHeight],
  );

  const layoutRef = useRef<BoardLayout | null>(null);
  const viewRef = useRef<BoardView | null>(null);
  const sceneRef = useRef<BoardScene | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const celebrationRef = useRef<number | null>(celebration?.id ?? null);
  const showFpsRef = useRef(showFps);
  // A layout effect runs before the GL context can start, so the scene always finds both.
  useLayoutEffect(() => {
    layoutRef.current = layout;
    viewRef.current = view;
  }, [layout, view]);
  useLayoutEffect(() => {
    showFpsRef.current = showFps;
  }, [showFps]);
  /** The layout the scene last showed; a drop compares it to tell whether its move has arrived. */
  const syncedLayoutRef = useRef<BoardLayout | null>(null);
  /** Cards held over a move that has not reached the scene yet; the next sync lets them go. */
  const pendingReleaseRef = useRef(false);
  const appActiveRef = useRef(
    AppState.currentState !== 'background' && AppState.currentState !== 'inactive',
  );
  const renderRef = useRef<(() => void) | null>(null);
  const frameRef = useRef<number | null>(null);

  /** Asks for a frame; the loop sleeps when nothing moves, so every change wakes it. */
  const wake = () => {
    if (frameRef.current !== null || renderRef.current === null || !appActiveRef.current) return;
    frameRef.current = requestAnimationFrame(renderRef.current);
  };

  useEffect(() => {
    if (showFps) wake();
  }, [showFps]);

  // A new layout: cards fly to their new places; a completed category bursts where it stood.
  useEffect(() => {
    const scene = sceneRef.current;
    if (layout === null || scene === null) {
      return;
    }
    const diff = scene.sync(layout, now());
    syncedLayoutRef.current = layout;
    if (pendingReleaseRef.current) {
      pendingReleaseRef.current = false;
      scene.release(now());
    }
    const celebrationId = celebration?.id ?? null;
    if (celebrationId !== null && celebrationId !== celebrationRef.current) {
      const gone = diff.removed.find((placement) => placement.pile === 'foundation');
      const rect = gone?.rect ?? layout.drawPile.rect;
      scene.burst({ x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, now());
    }
    celebrationRef.current = celebrationId;
    wake();
  }, [layout, celebration]);

  const regionKey = view === null ? null : `${view.region.width}x${view.region.height}`;
  const glRef = useRef<ExpoWebGLRenderingContext | null>(null);
  const glRendererRef = useRef<GLRenderer | null>(null);
  useEffect(() => {
    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      renderRef.current = null;
      sceneRef.current?.dispose();
      sceneRef.current = null;
      glRendererRef.current?.dispose();
      glRendererRef.current = null;
    };
  }, []);

  const startScene = () => {
    const currentView = viewRef.current;
    const currentLayout = layoutRef.current;
    if (currentView === null || currentLayout === null) {
      return;
    }
    sceneRef.current?.dispose();
    sceneRef.current = null;
    const scene = createBoardScene({
      region: currentView.region,
      font: wordFont(),
      categoryKicker: strings.board.categoryKicker,
    });
    scene.sync(currentLayout, now());
    syncedLayoutRef.current = currentLayout;
    pendingReleaseRef.current = false;
    sceneRef.current = scene;
  };

  // A new framed region rebuilds the arena in the live scene, keeping the cards and flights.
  useEffect(() => {
    const currentView = viewRef.current;
    if (currentView !== null) sceneRef.current?.setRegion(currentView.region);
    wake();
  }, [regionKey]);

  function onContextCreate(gl: ExpoWebGLRenderingContext) {
    if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    frameRef.current = null;
    renderRef.current = null;
    glRendererRef.current?.dispose();
    glRendererRef.current = null;
    glRef.current = gl;
    let glRenderer: GLRenderer;
    try {
      startScene();
      glRenderer = createGLRenderer(gl);
    } catch {
      sceneRef.current?.dispose();
      sceneRef.current = null;
      onUnavailable?.();
      return;
    }
    glRendererRef.current = glRenderer;
    const { renderer, endFrame, syncSize } = glRenderer;
    let frames = 0;
    let since = now();
    const render = () => {
      frameRef.current = null;
      const scene = sceneRef.current;
      const currentView = viewRef.current;
      if (scene !== null && currentView !== null) {
        const time = now();
        const { cameraOffset } = scene.update(time);
        const camera = currentView.camera;
        syncSize();
        withCameraShake(camera, cameraOffset, () => renderer.render(scene.scene, camera));
        endFrame();
        frames += 1;
        if (showFpsRef.current && time - since >= 1000) {
          setFps(Math.round((frames * 1000) / (time - since)));
          frames = 0;
          since = time;
        }
      }
      renderRef.current = render;
      if (showFpsRef.current || (scene !== null && !scene.isIdle())) wake();
    };
    renderRef.current = render;
    if (appActiveRef.current) render();
  }

  const boardPoint = (x: number, y: number): Point | null => {
    const currentView = viewRef.current;
    return currentView === null ? null : screenToBoard({ x, y }, currentView);
  };

  const handleTap = (x: number, y: number) => {
    const point = boardPoint(x, y);
    const currentLayout = layoutRef.current;
    if (point === null || currentLayout === null) return;
    const target = hitTest(point, currentLayout);
    if (target === null) return;
    if (target.kind === 'card') onCardPress?.(target.cardId);
    else if (target.kind === 'column') onColumnPress?.(target.columnIndex);
    else if (target.kind === 'slot') onFoundationSlotPress?.(target.slotIndex);
    else if (currentLayout.drawPile.canDraw) onDraw?.();
    else if (currentLayout.drawPile.canRecycle) onRecycle?.();
  };

  const handleDragStart = (x: number, y: number) => {
    const point = boardPoint(x, y);
    const currentLayout = layoutRef.current;
    if (point === null || currentLayout === null || !onCardDragStart) return;
    const target = hitTest(point, currentLayout);
    if (target?.kind !== 'card') return;
    const placement = currentLayout.cards.find((candidate) => candidate.card.id === target.cardId);
    if (!placement?.card.draggable) return;
    const cardIds = onCardDragStart(target.cardId);
    if (cardIds === null || cardIds.length === 0) return;
    const offset = {
      x: placement.rect.x + placement.rect.width / 2 - point.x,
      y: placement.rect.y + placement.rect.height / 2 - point.y,
    };
    pendingReleaseRef.current = false;
    const source = findDropTarget(
      {
        x: placement.rect.x + placement.rect.width / 2,
        y: placement.rect.y + placement.rect.height / 2,
      },
      dropZonesOf(currentLayout),
    );
    dragRef.current = { cardIds, offset, source };
    onDraggingChange?.(true);
    sceneRef.current?.carry(cardIds, { x: point.x + offset.x, y: point.y + offset.y }, now());
    wake();
  };

  const handleDragMove = (x: number, y: number) => {
    const drag = dragRef.current;
    const point = boardPoint(x, y);
    if (drag === null || point === null) return;
    sceneRef.current?.carry(
      drag.cardIds,
      { x: point.x + drag.offset.x, y: point.y + drag.offset.y },
      now(),
    );
    wake();
  };

  /** The flick in board points per second: the screen speed, in the direction it has on the table. */
  const boardVelocity = (x: number, y: number, vx: number, vy: number): Point => {
    const speed = Math.hypot(vx, vy);
    const from = boardPoint(x, y);
    const to = boardPoint(x + vx * 0.05, y + vy * 0.05);
    if (speed === 0 || from === null || to === null) return { x: 0, y: 0 };
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    if (length === 0) return { x: 0, y: 0 };
    return { x: ((to.x - from.x) / length) * speed, y: ((to.y - from.y) / length) * speed };
  };

  const handleDragEnd = async (x: number, y: number, vx: number, vy: number) => {
    const drag = dragRef.current;
    if (drag === null) return;
    dragRef.current = null;
    onDraggingChange?.(false);
    const point = boardPoint(x, y);
    const currentLayout = layoutRef.current;
    const destination =
      point === null || currentLayout === null
        ? null
        : aimDrop(
            { x: point.x + drag.offset.x, y: point.y + drag.offset.y },
            boardVelocity(x, y, vx, vy),
            dropZonesOf(currentLayout),
            drag.source,
            {
              minSpeed: dragConfig.throwSpeed,
              coneDegrees: dragConfig.throwAngle,
              nearRadius: dragConfig.nearMiss * currentLayout.cardSize.width,
              help: dragConfig.help,
            },
          ).destination;
    const shown = syncedLayoutRef.current;
    let result: DropResult | undefined;
    try {
      result = await onCardDrop?.(destination);
    } catch (cause: unknown) {
      // Release below so carried cards do not stay in hand if the drop handler rejects.
      if (__DEV__) console.warn('Board3DView: onCardDrop rejected', cause);
    }
    if (result === 'moved') {
      // The cards stay in hand until the scene shows the move, then fly straight to their new
      // places; letting go first would send them back to the old ones.
      if (syncedLayoutRef.current === shown) {
        pendingReleaseRef.current = true;
        return;
      }
    }
    sceneRef.current?.release(now());
    wake();
  };

  const handleDragCancel = () => {
    if (dragRef.current === null) return;
    dragRef.current = null;
    pendingReleaseRef.current = false;
    onDraggingChange?.(false);
    sceneRef.current?.release(now());
    wake();
    onCardDragCancel?.();
  };
  const cancelDragRef = useRef(handleDragCancel);
  useLayoutEffect(() => {
    cancelDragRef.current = handleDragCancel;
  });

  // A menu or dialog opening, or a new level, ends a drag in progress.
  useEffect(() => {
    cancelDragRef.current();
  }, [dragBlocked, dragResetKey]);

  // The loop sleeps in the background (a backgrounded app must not draw) and a drag ends there.
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      appActiveRef.current = state === 'active';
      if (state === 'active') {
        wake();
        return;
      }
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
      cancelDragRef.current();
    });
    return () => subscription.remove();
  }, []);

  const tap = useTapGesture({
    testID: 'board3d-tap',
    enabled: !dragBlocked,
    onActivate: (event) => {
      'worklet';
      scheduleOnRN(handleTap, event.x, event.y);
    },
  });

  const pan = usePanGesture({
    testID: 'board3d-pan',
    minDistance: dragMinDistance,
    enabled: !dragBlocked && !!onCardDragStart && !!onCardDrop,
    onActivate: (event) => {
      'worklet';
      scheduleOnRN(handleDragStart, event.x - event.translationX, event.y - event.translationY);
    },
    onUpdate: (event) => {
      'worklet';
      scheduleOnRN(handleDragMove, event.x, event.y);
    },
    onDeactivate: (event) => {
      'worklet';
      if (!event.canceled)
        scheduleOnRN(handleDragEnd, event.x, event.y, event.velocityX, event.velocityY);
    },
    onFinalize: (event) => {
      'worklet';
      if (event.canceled) scheduleOnRN(handleDragCancel);
    },
  });

  const gestures = useCompetingGestures(pan, tap);

  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (viewport === null || viewport.width !== width || viewport.height !== height) {
      setViewport({ width, height });
    }
  };

  return (
    <GestureDetector gesture={gestures}>
      <View testID="board3d" style={styles.root} onLayout={onLayout} collapsable={false}>
        {viewport !== null ? (
          <GLView style={StyleSheet.absoluteFill} onContextCreate={onContextCreate} />
        ) : null}
        {showFps ? (
          <Text testID="board3d-fps" style={styles.fps} pointerEvents="none">
            {devStrings.board.frameRate(fps)}
          </Text>
        ) : null}
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.feltDark,
  },
  fps: {
    position: 'absolute',
    top: spacing.xs,
    left: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.sm,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    color: colors.textOnDark,
    fontSize: 11,
  },
});
