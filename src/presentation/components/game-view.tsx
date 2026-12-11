import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useRef, useState } from 'react';
import type { CardId } from '@/domain/value-objects/card-id';
import { Board3DView } from '../board3d/board-3d-view';
import type { BoardStyle } from '../board3d/board-style';
import { DEFAULT_DRAG_CONFIG, type DragConfig } from '../drag/drag-config';
import { DragProvider, useDrag, type ScrollRef, type ViewRef } from '../drag/drag-context';
import { DragLayer } from '../drag/drag-layer';
import type { Rect } from '../drag/drop-zones';
import type { DropResult } from '../hooks/use-game';
import type { Destination } from '../models/destination';
import { colors, spacing } from '../theme';
import { calculateCardSize, cardLayout } from '../layout/card-layout';
import type { GameViewModel } from '../selectors/game-view-model';
import { DrawPile } from './draw-pile';
import { CategoryCelebration, type CategoryCelebrationViewModel } from './category-celebration';
import { FeedbackBanner, type FeedbackViewModel } from './feedback-banner';
import { GameActionBar, type GameActionBarItem } from './game-action-bar';
import { Foundation } from './foundation';
import { GameHeader } from './game-header';
import { LevelCompletedOverlay } from './level-completed-overlay';
import { MenuModal } from './menu-modal';
import { OutOfMovesOverlay } from './out-of-moves-overlay';
import type { AssociationCost } from '@/application/association-cost';
import type { JoinAnimation } from '@/application/options/app-options';
import { RulesModal } from './rules-modal';
import { Tableau } from './tableau';
import { WastePile } from './waste-pile';

export type GameViewProps = {
  readonly viewModel: GameViewModel;
  /**
   * The classic board (default) or the 3D board (`docs/game-rules.md` §12.6). `null` shows no board
   * while the style is not known yet.
   */
  readonly boardStyle?: BoardStyle | null;
  readonly feedback?: FeedbackViewModel | null;
  readonly celebration?: CategoryCelebrationViewModel | null;
  readonly hasNextLevel?: boolean;
  /** Buttons in the bar under the board, built by the screen. Blocked during a drag. */
  readonly actions?: readonly GameActionBarItem[];
  readonly menuVisible?: boolean;
  readonly rulesVisible?: boolean;
  /** The Wrong association option, for the rules text. */
  readonly associationCost?: AssociationCost;
  /** The Word joins category style for the foundation slots (`docs/game-rules.md` §8.2). */
  readonly joinAnimation?: JoinAnimation;
  readonly onMenuPress?: () => void;
  readonly onCloseMenu?: () => void;
  readonly onShowRules?: () => void;
  readonly onCloseRules?: () => void;
  readonly onRestart?: () => void;
  readonly onExit?: () => void;
  readonly onReplay?: () => void;
  readonly onNextLevel?: () => void;
  readonly onLevelSelect?: () => void;
  /** New level from the win overlay. Only given for a generated game. */
  readonly onNewLevel?: () => void;
  /** New level from the game menu. Only given for a generated game. */
  readonly onMenuNewLevel?: () => void;
  readonly newLevelPending?: boolean;
  readonly newLevelError?: string | null;
  readonly onGrantMoves?: () => void;
  /** Undo from the out-of-moves overlay; given only when undo is available there. */
  readonly onOutOfMovesUndo?: () => void;
  readonly onDraw?: () => void;
  readonly onRecycle?: () => void;
  readonly onCardPress?: (cardId: CardId) => void;
  readonly onColumnPress?: (columnIndex: number) => void;
  readonly onFoundationSlotPress?: (slotIndex: number) => void;
  readonly onCardDragStart?: (cardId: CardId) => readonly CardId[] | null;
  readonly onCardDrop?: (destination: Destination | null) => Promise<DropResult>;
  readonly onCardDragCancel?: () => void;
  readonly dragMeasure?: (ref: ViewRef) => Promise<Rect | null>;
  readonly dragResetKey?: string;
  /** Start distance, snap-back time and ghost scale for drags. */
  readonly dragConfig?: DragConfig;
  readonly dragBlocked?: boolean;
  /** Shows the 3D board's frame-rate counter (development tools). */
  readonly showFps?: boolean;
};

/**
 * The pure game board. It renders a view model and forwards taps and drags; it holds no rules
 * and no domain state. Dragging is only active when the drag callbacks are provided.
 */
export function GameView({ boardStyle = 'classic', ...props }: GameViewProps) {
  if (boardStyle === null) {
    return <View style={styles.root} />;
  }
  return boardStyle === '3d' ? (
    <GameBoard3DWithFallback {...props} />
  ) : (
    <ClassicGameView {...props} />
  );
}

/**
 * The 3D board, or the classic board in its place when the 3D board cannot start. Leaving the 3D
 * style unmounts this, so switching back to 3D tries the 3D board again.
 */
function GameBoard3DWithFallback(props: GameViewProps) {
  const [unavailable, setUnavailable] = useState(false);
  if (unavailable) {
    return <ClassicGameView {...props} />;
  }
  return <GameBoard3D {...props} onUnavailable={() => setUnavailable(true)} />;
}

function ClassicGameView({
  onCardDragStart,
  onCardDrop,
  onCardDragCancel,
  dragMeasure,
  dragResetKey,
  dragConfig,
  dragBlocked = false,
  ...boardProps
}: GameViewProps) {
  if (!onCardDragStart || !onCardDrop) return <GameBoard {...boardProps} />;
  const blocked =
    dragBlocked ||
    !!boardProps.menuVisible ||
    !!boardProps.rulesVisible ||
    boardProps.viewModel.isLevelCompleted ||
    boardProps.viewModel.isOutOfMoves;
  return (
    <DragProvider
      onDragStart={onCardDragStart}
      onDrop={onCardDrop}
      onDragCancel={onCardDragCancel}
      measure={dragMeasure}
      blocked={blocked}
      resetKey={dragResetKey}
      config={dragConfig}
    >
      <GameBoard {...boardProps} withDragLayer />
    </DragProvider>
  );
}

type GameBoardProps = Omit<
  GameViewProps,
  'onCardDragStart' | 'onCardDrop' | 'onCardDragCancel' | 'dragMeasure' | 'dragConfig'
> & { readonly withDragLayer?: boolean };

type GameBoard3DProps = GameViewProps & { readonly onUnavailable?: () => void };

/**
 * The 3D board with the shared header, banners, action bar and overlays. It lifts nothing while a
 * menu, dialog or end overlay is open, as the classic board does.
 */
function GameBoard3D({
  viewModel,
  feedback = null,
  actions = [],
  celebration,
  dragConfig = DEFAULT_DRAG_CONFIG,
  dragBlocked = false,
  onCardDragStart,
  onCardDrop,
  onCardDragCancel,
  onUnavailable,
  ...props
}: GameBoard3DProps) {
  const [dragging, setDragging] = useState(false);
  const blocked =
    dragBlocked ||
    !!props.menuVisible ||
    !!props.rulesVisible ||
    viewModel.isLevelCompleted ||
    viewModel.isOutOfMoves;

  return (
    <View style={styles.root}>
      <GameHeader
        levelName={viewModel.levelName}
        movesRemaining={viewModel.movesRemaining}
        completedCategories={viewModel.completedCategories}
        totalCategories={viewModel.totalCategories}
        onMenuPress={props.onMenuPress}
        onBackPress={props.onExit}
      />
      <View testID="board-area" style={styles.boardArea}>
        <Board3DView
          viewModel={viewModel}
          celebration={celebration}
          dragMinDistance={dragConfig.minDistance}
          dragBlocked={blocked}
          dragResetKey={props.dragResetKey}
          showFps={props.showFps}
          onDraggingChange={setDragging}
          onCardPress={props.onCardPress}
          onColumnPress={props.onColumnPress}
          onFoundationSlotPress={props.onFoundationSlotPress}
          onDraw={props.onDraw}
          onRecycle={props.onRecycle}
          onCardDragStart={onCardDragStart}
          onCardDrop={onCardDrop}
          onCardDragCancel={onCardDragCancel}
          onUnavailable={onUnavailable}
        />
        <FeedbackBanner feedback={feedback} />
        <CategoryCelebration key={celebration?.id ?? 'none'} celebration={celebration ?? null} />
      </View>
      <GameActionBar items={actions} blocked={dragging} />
      <GameOverlays viewModel={viewModel} {...props} />
    </View>
  );
}

type GameOverlaysProps = Pick<
  GameViewProps,
  | 'viewModel'
  | 'hasNextLevel'
  | 'menuVisible'
  | 'rulesVisible'
  | 'associationCost'
  | 'onCloseMenu'
  | 'onRestart'
  | 'onMenuNewLevel'
  | 'onShowRules'
  | 'onExit'
  | 'onCloseRules'
  | 'onNextLevel'
  | 'onReplay'
  | 'onLevelSelect'
  | 'onNewLevel'
  | 'newLevelPending'
  | 'newLevelError'
  | 'onOutOfMovesUndo'
  | 'onGrantMoves'
>;

/** The menu, rules and end-of-level overlays, shared by both boards. */
function GameOverlays({
  viewModel,
  hasNextLevel = false,
  menuVisible = false,
  rulesVisible = false,
  associationCost = 'charge',
  onCloseMenu,
  onRestart,
  onMenuNewLevel,
  onShowRules,
  onExit,
  onCloseRules,
  onNextLevel,
  onReplay,
  onLevelSelect,
  onNewLevel,
  newLevelPending,
  newLevelError,
  onOutOfMovesUndo,
  onGrantMoves,
}: GameOverlaysProps) {
  return (
    <>
      <MenuModal
        visible={menuVisible}
        onClose={onCloseMenu ?? (() => undefined)}
        onRestart={onRestart}
        onNewLevel={onMenuNewLevel}
        onShowRules={onShowRules}
        onExit={onExit}
      />
      <RulesModal
        visible={rulesVisible}
        associationCost={associationCost}
        onClose={onCloseRules ?? (() => undefined)}
      />
      <LevelCompletedOverlay
        visible={viewModel.isLevelCompleted}
        levelName={viewModel.levelName}
        hasNextLevel={hasNextLevel}
        onNextLevel={onNextLevel}
        onReplay={onReplay}
        onLevelSelect={onLevelSelect}
        onNewLevel={onNewLevel}
        newLevelPending={newLevelPending}
        newLevelError={newLevelError}
      />
      <OutOfMovesOverlay
        visible={viewModel.isOutOfMoves}
        onUndo={onOutOfMovesUndo}
        onGrantMoves={onGrantMoves}
        onRestart={onRestart}
        onLevelSelect={onLevelSelect}
      />
    </>
  );
}

/** All sizing is derived from the current window and the level's column count. */
function GameBoard({
  withDragLayer = false,
  viewModel,
  feedback = null,
  actions = [],
  hasNextLevel = false,
  menuVisible = false,
  rulesVisible = false,
  associationCost = 'charge',
  joinAnimation = 'dip',
  onMenuPress,
  onCloseMenu,
  onShowRules,
  onCloseRules,
  onRestart,
  onExit,
  onReplay,
  onNextLevel,
  onLevelSelect,
  onNewLevel,
  onMenuNewLevel,
  newLevelPending,
  newLevelError,
  onGrantMoves,
  onOutOfMovesUndo,
  onDraw,
  onRecycle,
  onCardPress,
  onColumnPress,
  onFoundationSlotPress,
  celebration,
}: GameBoardProps) {
  const { isDragging, boardClipRef } = useDrag();
  const foundationScrollRef: ScrollRef = useRef(null);
  const tableauScrollRef: ScrollRef = useRef(null);
  const { width: windowWidth } = useWindowDimensions();
  const columnCount = Math.max(1, viewModel.tableauColumns.length);
  const cardSize = calculateCardSize(windowWidth, columnCount);

  return (
    <View style={styles.root}>
      <GameHeader
        levelName={viewModel.levelName}
        movesRemaining={viewModel.movesRemaining}
        completedCategories={viewModel.completedCategories}
        totalCategories={viewModel.totalCategories}
        onMenuPress={onMenuPress}
        onBackPress={onExit}
      />

      <View testID="pile-row" style={styles.pileRow}>
        <View style={styles.wasteSlot}>
          <WastePile
            wastePile={viewModel.wastePile}
            cardWidth={cardSize.width}
            cardHeight={cardSize.height}
            onCardPress={onCardPress}
          />
        </View>
        <DrawPile
          remainingCount={viewModel.drawPile.remainingCount}
          canDraw={viewModel.drawPile.canDraw}
          canRecycle={viewModel.drawPile.canRecycle}
          cardWidth={cardSize.width}
          cardHeight={cardSize.height}
          onDraw={onDraw}
          onRecycle={onRecycle}
        />
      </View>

      <View testID="board-area" style={styles.boardArea}>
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
            onSlotPress={onFoundationSlotPress}
            scrollRef={foundationScrollRef}
            joinAnimation={joinAnimation}
          />
          <Tableau
            columns={viewModel.tableauColumns}
            cardWidth={cardSize.width}
            cardHeight={cardSize.height}
            onCardPress={onCardPress}
            onColumnPress={onColumnPress}
            scrollRef={tableauScrollRef}
          />
        </ScrollView>

        <FeedbackBanner feedback={feedback} />

        <CategoryCelebration key={celebration?.id ?? 'none'} celebration={celebration ?? null} />
      </View>
      <GameActionBar items={actions} blocked={isDragging} />
      <GameOverlays
        viewModel={viewModel}
        hasNextLevel={hasNextLevel}
        menuVisible={menuVisible}
        rulesVisible={rulesVisible}
        associationCost={associationCost}
        onCloseMenu={onCloseMenu}
        onRestart={onRestart}
        onMenuNewLevel={onMenuNewLevel}
        onShowRules={onShowRules}
        onExit={onExit}
        onCloseRules={onCloseRules}
        onNextLevel={onNextLevel}
        onReplay={onReplay}
        onLevelSelect={onLevelSelect}
        onNewLevel={onNewLevel}
        newLevelPending={newLevelPending}
        newLevelError={newLevelError}
        onOutOfMovesUndo={onOutOfMovesUndo}
        onGrantMoves={onGrantMoves}
      />
      {withDragLayer ? <DragLayer /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.felt,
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
    backgroundColor: colors.feltDark,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.12)',
  },
  wasteSlot: {
    flex: 1,
    minWidth: 0,
  },
});
