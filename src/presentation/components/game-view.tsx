import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import type {
  BoardStyle,
  CompleteAnimation,
  JoinAnimation,
} from '@/application/options/app-options';
import type { CardId } from '@/domain/value-objects/card-id';
import { Board3DView } from '../board3d/board-3d-view';
import { DEFAULT_DRAG_CONFIG, type DragConfig } from '../drag/drag-config';
import {
  DragProvider,
  useDrag,
  type ScrollRef,
  type ViewNode,
  type ViewRef,
} from '../drag/drag-context';
import { DragLayer } from '../drag/drag-layer';
import type { Rect } from '../drag/drop-zones';
import type { DropResult } from '../hooks/use-game';
import type { Destination } from '../models/destination';
import type { TablePhase } from '../models/table-motion';
import { calculateCardSize, cardLayout } from '../layout/card-layout';
import type { GameViewModel } from '../selectors/game-view-model';
import { spacing } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { CategoryCelebration, type CategoryCelebrationViewModel } from './category-celebration';
import { DrawPile } from './draw-pile';
import { FeedbackBanner, type FeedbackViewModel } from './feedback-banner';
import { CardRectsProvider } from './card-rects';
import { DealLayer } from './deal-layer';
import { Foundation } from './foundation';
import { GameActionBar, type GameActionBarItem } from './game-action-bar';
import { GameHeader } from './game-header';
import { KeyFlightLayer, type KeyFlight } from './key-flight-layer';
import { Tableau } from './tableau';
import { ShuffleLayer } from './shuffle-layer';
import { TableMotionContext } from './table-motion-context';
import { WastePile } from './waste-pile';

/** Dragging a card onto a destination. Without it the board is tap-only. */
export type GameViewDrag = {
  readonly onStart: (cardId: CardId) => readonly CardId[] | null;
  readonly onDrop: (destination: Destination | null) => Promise<DropResult>;
  readonly onCancel?: () => void;
  readonly measure?: (ref: ViewRef) => Promise<Rect | null>;
  readonly resetKey?: string;
  /** Start distance, snap-back time and ghost scale. */
  readonly config?: DragConfig;
};

/** Dealing a level (`docs/game-rules.md` §12.9). The classic board only. */
export type GameViewMotion = {
  readonly phase: TablePhase;
  /** True for a deal that follows a shuffle. */
  readonly fromCentre?: boolean;
  /** The deal has ended, or the player tapped to skip it. */
  readonly onDealt: () => void;
};

const AT_REST: GameViewMotion = { phase: 'rest', onDealt: () => undefined };

export type GameViewProps = {
  readonly viewModel: GameViewModel;
  /**
   * The classic board (default) or the 3D board (`docs/game-rules.md` §12.6). `null` shows no board
   * while the style is not known yet.
   */
  readonly boardStyle?: BoardStyle | null;
  readonly feedback?: FeedbackViewModel | null;
  readonly celebration?: CategoryCelebrationViewModel | null;
  /** Buttons in the bar under the board, built by the screen. Blocked during a drag. */
  readonly actions?: readonly GameActionBarItem[];
  /** The Word joins category style for the foundation slots (`docs/game-rules.md` §8.2). */
  readonly joinAnimation?: JoinAnimation;
  /** The Category completes style for the foundation slots (`docs/game-rules.md` §8.3). */
  readonly completeAnimation?: CompleteAnimation;
  /** A completing category's animation has ended (`docs/game-rules.md` §8.3). */
  readonly onCompletionDone?: (id: number) => void;
  /** The keys just collected, each flying to its lock (classic board; `docs/game-rules.md` §13). */
  readonly keyFlights?: readonly KeyFlight[];
  /** A key flight has ended or could not start. */
  readonly onKeyFlightDone?: (id: number) => void;
  /** Counts restarts; a new value shows every tableau word at rest (classic board). */
  readonly dealKey?: number;
  /** Shows the 3D board's frame-rate counter (development builds). */
  readonly showFps?: boolean;
  readonly onMenuPress?: () => void;
  readonly onExit?: () => void;
  readonly onDraw?: () => void;
  readonly onRecycle?: () => void;
  readonly onCardPress?: (cardId: CardId) => void;
  readonly onColumnPress?: (columnIndex: number) => void;
  readonly onFoundationSlotPress?: (slotIndex: number) => void;
  readonly drag?: GameViewDrag;
  /** True while a menu, dialog or end overlay covers the board; nothing lifts then. */
  readonly dragBlocked?: boolean;
  readonly motion?: GameViewMotion;
  /** True for the empty table before its level exists: the header counts are blank. */
  readonly pending?: boolean;
};

/**
 * The pure game board. It renders a view model and forwards taps and drags; it holds no rules
 * and no domain state, and no menus or overlays (the screen owns those). Dragging is only active
 * when `drag` is provided.
 */
export function GameView({ boardStyle = 'classic', ...props }: GameViewProps) {
  const styles = useThemedStyles(makeStyles);
  if (boardStyle === null) {
    return <View style={styles.root} />;
  }
  return boardStyle === '3d' ? <Board3DWithFallback {...props} /> : <ClassicBoard {...props} />;
}

type ChromeProps = Pick<
  GameViewProps,
  'viewModel' | 'feedback' | 'celebration' | 'actions' | 'onMenuPress' | 'onExit' | 'pending'
> & {
  readonly dragging: boolean;
  /** The classic board's draw and waste piles, between the header and the board area. */
  readonly pileRow?: ReactNode;
  /** Takes every touch under the header, over the piles, the board and the action bar. */
  readonly shield?: ReactNode;
  /** Drawn above everything else (the carried cards). */
  readonly overlay?: ReactNode;
  /** The board surface: classic scroll view or 3D canvas. */
  readonly children: ReactNode;
};

/** The header, board area with floating hints, and action bar, shared by both boards. */
function GameChrome({
  viewModel,
  feedback = null,
  celebration = null,
  actions = [],
  onMenuPress,
  onExit,
  pending,
  dragging,
  pileRow,
  shield,
  overlay,
  children,
}: ChromeProps) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.root}>
      <GameHeader
        levelName={viewModel.levelName}
        movesRemaining={viewModel.movesRemaining}
        completedCategories={viewModel.completedCategories}
        totalCategories={viewModel.totalCategories}
        onMenuPress={onMenuPress}
        onBackPress={onExit}
        pending={pending}
      />
      <View style={styles.table}>
        {pileRow}
        <View testID="board-area" style={styles.boardArea}>
          {children}
          <FeedbackBanner feedback={feedback} />
          <CategoryCelebration key={celebration?.id ?? 'none'} celebration={celebration} />
        </View>
        <GameActionBar items={actions} blocked={dragging} />
        {shield}
      </View>
      {overlay}
    </View>
  );
}

/**
 * The 3D board, or the classic board in its place when the 3D board cannot start. Leaving the 3D
 * style unmounts this, so switching back to 3D tries the 3D board again.
 */
function Board3DWithFallback(props: Omit<GameViewProps, 'boardStyle'>) {
  const [unavailable, setUnavailable] = useState(false);
  if (unavailable) {
    return <ClassicBoard {...props} />;
  }
  return <Board3D {...props} onUnavailable={() => setUnavailable(true)} />;
}

function Board3D({
  drag,
  dragBlocked = false,
  showFps,
  onUnavailable,
  motion: _motion,
  ...props
}: Omit<GameViewProps, 'boardStyle'> & { readonly onUnavailable: () => void }) {
  const [dragging, setDragging] = useState(false);
  return (
    <GameChrome {...props} dragging={dragging}>
      <Board3DView
        viewModel={props.viewModel}
        celebration={props.celebration}
        dragMinDistance={(drag?.config ?? DEFAULT_DRAG_CONFIG).minDistance}
        dragConfig={drag?.config ?? DEFAULT_DRAG_CONFIG}
        dragBlocked={dragBlocked}
        dragResetKey={drag?.resetKey}
        showFps={showFps}
        onDraggingChange={setDragging}
        onCardPress={props.onCardPress}
        onColumnPress={props.onColumnPress}
        onFoundationSlotPress={props.onFoundationSlotPress}
        onDraw={props.onDraw}
        onRecycle={props.onRecycle}
        onCardDragStart={drag?.onStart}
        onCardDrop={drag?.onDrop}
        onCardDragCancel={drag?.onCancel}
        onUnavailable={onUnavailable}
      />
    </GameChrome>
  );
}

/** The classic board, inside a `DragProvider` when dragging is on. */
function ClassicBoard({ drag, dragBlocked = false, ...props }: Omit<GameViewProps, 'boardStyle'>) {
  if (!drag) {
    return <ClassicSurface {...props} withDragLayer={false} />;
  }
  return (
    <DragProvider
      onDragStart={drag.onStart}
      onDrop={drag.onDrop}
      onDragCancel={drag.onCancel}
      measure={drag.measure}
      blocked={dragBlocked}
      resetKey={drag.resetKey}
      config={drag.config}
    >
      <ClassicSurface {...props} withDragLayer />
    </DragProvider>
  );
}

type ClassicSurfaceProps = Omit<
  GameViewProps,
  'boardStyle' | 'drag' | 'dragBlocked' | 'showFps'
> & {
  readonly withDragLayer: boolean;
};

/** All sizing is derived from the current window and the level's column count. */
function ClassicSurface({
  withDragLayer,
  joinAnimation = 'dip',
  completeAnimation = 'dip',
  onCompletionDone,
  keyFlights = [],
  onKeyFlightDone,
  dealKey,
  motion = AT_REST,
  ...props
}: ClassicSurfaceProps) {
  const styles = useThemedStyles(makeStyles);
  const { viewModel, onCardPress } = props;
  const { isDragging, boardClipRef } = useDrag();
  const foundationScrollRef: ScrollRef = useRef(null);
  const tableauScrollRef: ScrollRef = useRef(null);
  const { width: windowWidth } = useWindowDimensions();
  const columnCount = Math.max(1, viewModel.tableauColumns.length);
  const cardSize = calculateCardSize(windowWidth, columnCount);
  const pileRef = useRef<ViewNode>(null);
  // Shared, so the deal takes over the deck where the shuffle left it.
  const shuffleRound = useSharedValue(0);
  const { phase, onDealt, fromCentre = false } = motion;
  const dealing = phase === 'dealing';

  // As soon as the cards are out of sight: a scroll reaches the measured positions only after the
  // native view has reported it, so scrolling when the deal starts could come too late.
  const covered = phase === 'covered' || phase === 'shuffling';
  useLayoutEffect(() => {
    if (covered) {
      boardClipRef.current?.scrollTo?.({ y: 0, animated: false });
    }
  }, [covered, boardClipRef]);

  const pileRow = (
    <View testID="pile-row" style={styles.pileRow}>
      <View style={styles.wasteSlot}>
        <WastePile
          wastePile={viewModel.wastePile}
          cardWidth={cardSize.width}
          cardHeight={cardSize.height}
          onCardPress={onCardPress}
        />
      </View>
      <View ref={pileRef} collapsable={false}>
        <DrawPile
          remainingCount={viewModel.drawPile.remainingCount}
          canDraw={viewModel.drawPile.canDraw}
          canRecycle={viewModel.drawPile.canRecycle}
          cardWidth={cardSize.width}
          cardHeight={cardSize.height}
          onDraw={props.onDraw}
          onRecycle={props.onRecycle}
        />
      </View>
    </View>
  );

  const tableMotion = { phase, fromCentre };

  const shield =
    phase === 'rest' ? null : (
      <Pressable
        testID="table-shield"
        onPress={dealing ? onDealt : undefined}
        style={StyleSheet.absoluteFill}
      />
    );

  const overlay = (
    <>
      {dealing ? (
        <DealLayer
          columns={viewModel.tableauColumns}
          cardWidth={cardSize.width}
          cardHeight={cardSize.height}
          pileRef={pileRef}
          fromCentre={fromCentre}
          shuffleRound={shuffleRound}
          onDealt={onDealt}
        />
      ) : null}
      {phase === 'shuffling' ? (
        <ShuffleLayer
          cardWidth={cardSize.width}
          cardHeight={cardSize.height}
          round={shuffleRound}
        />
      ) : null}
      {withDragLayer ? <DragLayer /> : null}
      {keyFlights.length > 0 && onKeyFlightDone ? (
        <KeyFlightLayer flights={keyFlights} onFlightDone={onKeyFlightDone} />
      ) : null}
    </>
  );

  return (
    <CardRectsProvider>
      <TableMotionContext.Provider value={tableMotion}>
        <GameChrome
          {...props}
          dragging={isDragging}
          pileRow={pileRow}
          shield={shield}
          overlay={overlay}
        >
          <ScrollView
            ref={boardClipRef}
            testID="board-scroll"
            scrollEnabled={!isDragging}
            style={styles.board}
            contentContainerStyle={styles.boardContent}
            showsVerticalScrollIndicator={false}
          >
            <Foundation
              slots={viewModel.foundationSlots}
              screenWidth={windowWidth}
              cardWidth={cardSize.width}
              cardHeight={cardSize.height}
              onSlotPress={props.onFoundationSlotPress}
              scrollRef={foundationScrollRef}
              joinAnimation={joinAnimation}
              completeAnimation={completeAnimation}
              onCompletionDone={onCompletionDone}
            />
            <Tableau
              columns={viewModel.tableauColumns}
              cardWidth={cardSize.width}
              cardHeight={cardSize.height}
              onCardPress={onCardPress}
              onColumnPress={props.onColumnPress}
              scrollRef={tableauScrollRef}
              joinAnimation={joinAnimation}
              dealKey={dealKey}
            />
          </ScrollView>
        </GameChrome>
      </TableMotionContext.Provider>
    </CardRectsProvider>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: 'transparent',
    },
    table: {
      flex: 1,
    },
    boardArea: {
      flex: 1,
    },
    board: {
      flex: 1,
    },
    boardContent: {
      paddingHorizontal: cardLayout.boardPadding,
      paddingTop: spacing.sm,
      paddingBottom: spacing.md,
      gap: spacing.md,
    },
    pileRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      alignItems: 'flex-start',
      gap: spacing.md,
      paddingHorizontal: cardLayout.boardPadding,
      paddingTop: spacing.sm,
      paddingBottom: spacing.sm,
      backgroundColor: theme.colors.headerBar,
      borderBottomWidth: 1,
      borderBottomColor: theme.colors.headerBarBorder,
    },
    wasteSlot: {
      flex: 1,
      minWidth: 0,
    },
  });
