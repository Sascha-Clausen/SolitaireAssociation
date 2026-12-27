import { useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import type { CompleteAnimation, JoinAnimation } from '@/presentation/options/presentation-options';
import type { CardId } from '@/domain/value-objects/card-id';
import type { DragConfig } from '../drag/drag-config';
import {
  DragProvider,
  useDrag,
  type ScrollRef,
  type ViewNode,
  type ViewRef,
} from '../drag/drag-context';
import { DragLayer } from '../drag/drag-layer';
import type { Rect } from '../drag/drop-zones';
import type { AimReport } from '../drag/throw-aim';
import { useBoardLayout } from '../hooks/use-board-layout';
import type { DropResult, GameCommands, GameCuesView } from '../hooks/use-game';
import type { Destination } from '../models/destination';
import type { TablePhase } from '../models/table-motion';
import type { BoardLayout } from '../layout/board-layout';
import { PILE_GAP } from '../layout/draw-turn';
import type { GameViewModel } from '../selectors/game-view-model';
import { spacing } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { CategoryCelebration } from './category-celebration';
import { DrawPile } from './draw-pile';
import { FeedbackBanner } from './feedback-banner';
import { BoardEffectsContext } from './board-effects-context';
import { CardTravelLayer } from './card-travel-layer';
import { CardRectsProvider, useBoardRects, useJoinedRef, type BoardRects } from './card-rects';
import { DealLayer } from './deal-layer';
import { Foundation } from './foundation';
import { GameActionBar, type GameActionBarItem } from './game-action-bar';
import { GameHeader } from './game-header';
import { KeyFlightLayer } from './key-flight-layer';
import { ShuffleLayer } from './shuffle-layer';
import { Tableau } from './tableau';
import { TableauStripProvider } from './tableau-strip-context';
import { TableMotionContext } from './table-motion-context';
import { WastePile } from './waste-pile';
import { WinBurst } from './win-burst';

/** Dragging a card onto a destination. Without it the board is tap-only. */
export type GameViewDrag = {
  readonly onStart: (cardId: CardId) => readonly CardId[] | null;
  readonly onDrop: (destination: Destination | null) => Promise<DropResult>;
  readonly onCancel?: () => void;
  /** Hears how each release was aimed (the Throw lab). */
  readonly onAim?: (report: AimReport) => void;
  /** The player starts to scroll the board, so the piles move (the Throw lab). */
  readonly onScroll?: () => void;
  readonly measure?: (ref: ViewRef) => Promise<Rect | null>;
  readonly resetKey?: string;
  /** Start distance, snap-back time and ghost scale. */
  readonly config?: DragConfig;
};

/** Taps on the board. A missing one makes its part of the board do nothing. */
export type GameViewCommands = Partial<
  Pick<GameCommands, 'draw' | 'recycle' | 'pressCard' | 'pressColumn' | 'pressFoundationSlot'>
>;

/** The transient cues the board draws. Pulses and the held category come with the view model. */
export type GameViewCues = Partial<
  Pick<
    GameCuesView,
    | 'hint'
    | 'celebration'
    | 'onCompletionDone'
    | 'travels'
    | 'onTravelDone'
    | 'pileWaiting'
    | 'win'
    | 'onWinDone'
    | 'skipWin'
    | 'movesPulse'
    | 'movesCountUp'
    | 'refusal'
    | 'keyFlights'
    | 'onKeyFlightDone'
    | 'drawnCardId'
    | 'dealKey'
  >
>;

/** Dealing a level (`docs/game-rules.md` §12.9). */
export type GameViewMotion = {
  readonly phase: TablePhase;
  /** True for a deal that follows a shuffle. */
  readonly fromCentre?: boolean;
  /** The deal has ended, or the player tapped to skip it. */
  readonly onDealt: () => void;
};

const NO_TRAVELS: GameCuesView['travels'] = [];

/** The selected card and every card it would carry. */
function liftedCardIdsOf({ tableauColumns, wastePile }: GameViewModel): ReadonlySet<CardId> {
  const selected = [...tableauColumns.flatMap((column) => column.cards), ...wastePile.cards].find(
    (card) => card.selected,
  );
  if (selected === undefined) {
    return new Set();
  }
  return new Set(selected.dragStackCardIds.length > 0 ? selected.dragStackCardIds : [selected.id]);
}

const AT_REST: GameViewMotion = { phase: 'rest', onDealt: () => undefined };

export type GameViewProps = {
  readonly viewModel: GameViewModel;
  readonly commands?: GameViewCommands;
  readonly cues?: GameViewCues;
  /** Buttons in the bar under the board, built by the screen. Blocked during a drag. */
  readonly actions?: readonly GameActionBarItem[];
  /** The Word joins category style for the foundation slots (`docs/game-rules.md` §8.2). */
  readonly joinAnimation?: JoinAnimation;
  /** The Category completes style for the foundation slots (`docs/game-rules.md` §8.3). */
  readonly completeAnimation?: CompleteAnimation;
  readonly onMenuPress?: () => void;
  readonly onExit?: () => void;
  readonly drag?: GameViewDrag;
  /** True while a menu, dialog or end overlay covers the board; nothing lifts then. */
  readonly dragBlocked?: boolean;
  readonly motion?: GameViewMotion;
  /** The registry of the board's places, shared with the game so it can measure them. */
  readonly boardRects?: BoardRects;
  /** True for the empty table before its level exists: the header counts are blank. */
  readonly pending?: boolean;
  /** Height the screen keeps for itself below the board (the Throw lab's sliders). */
  readonly reservedHeight?: number;
};

type ChromeProps = Pick<
  GameViewProps,
  'viewModel' | 'cues' | 'actions' | 'onMenuPress' | 'onExit' | 'pending'
> & {
  readonly dragging: boolean;
  /** The draw and waste piles, between the header and the board area. */
  readonly pileRow?: ReactNode;
  /** Takes every touch under the header, over the piles, the board and the action bar. */
  readonly shield?: ReactNode;
  /** Drawn above everything else (the carried cards). */
  readonly overlay?: ReactNode;
  /** The board surface. */
  readonly children: ReactNode;
};

/** The header, board area with floating hints, and action bar. */
function GameChrome({
  viewModel,
  cues = {},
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
  const { hint = null, celebration = null, movesPulse = null, movesCountUp = null } = cues;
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
        movesPulseKey={movesPulse}
        movesCountUp={movesCountUp}
      />
      <View style={styles.table}>
        {pileRow}
        <View testID="board-area" style={styles.boardArea}>
          {children}
          <FeedbackBanner feedback={hint} />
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
 * The pure game board. It renders a view model and forwards taps and drags; it holds no rules
 * and no domain state, and no menus or overlays (the screen owns those). Dragging is only active
 * when `drag` is provided.
 */
export function GameView({
  drag,
  dragBlocked = false,
  reservedHeight = 0,
  ...props
}: GameViewProps) {
  const layout = useBoardLayout(
    props.viewModel.tableauColumns.length,
    props.viewModel.foundationSlots.length,
    reservedHeight,
  );
  const board = drag ? (
    <DragProvider
      onDragStart={drag.onStart}
      onDrop={drag.onDrop}
      onDragCancel={drag.onCancel}
      onAim={drag.onAim}
      measure={drag.measure}
      blocked={dragBlocked}
      resetKey={drag.resetKey}
      config={drag.config}
    >
      <BoardSurface {...props} layout={layout} onScroll={drag.onScroll} withDragLayer />
    </DragProvider>
  ) : (
    <BoardSurface {...props} layout={layout} withDragLayer={false} />
  );
  return (
    // Around the drag too: it lifts and lands a run by the strips of the board.
    <TableauStripProvider height={layout.stripHeight}>{board}</TableauStripProvider>
  );
}

type BoardSurfaceProps = Omit<GameViewProps, 'drag' | 'dragBlocked' | 'reservedHeight'> & {
  readonly layout: BoardLayout;
  readonly withDragLayer: boolean;
  readonly onScroll?: () => void;
};

/** All sizing comes from `layout`: the window and the level's column and slot counts. */
function BoardSurface({
  layout,
  withDragLayer,
  onScroll,
  joinAnimation = 'dip',
  completeAnimation = 'dip',
  commands = {},
  motion = AT_REST,
  boardRects,
  ...props
}: BoardSurfaceProps) {
  const styles = useThemedStyles(makeStyles);
  const { viewModel } = props;
  const {
    onCompletionDone,
    travels = NO_TRAVELS,
    onTravelDone,
    pileWaiting = false,
    refusal = null,
    win = null,
    onWinDone,
    skipWin,
    keyFlights = [],
    onKeyFlightDone,
    drawnCardId,
    dealKey,
  } = props.cues ?? {};
  const onCardPress = commands.pressCard;
  const { isDragging, boardClipRef } = useDrag();
  const foundationScrollRef: ScrollRef = useRef(null);
  const tableauScrollRef: ScrollRef = useRef(null);
  const { cardSize, sidePadding } = layout;
  const boardSides = { paddingHorizontal: sidePadding };

  const pileRef = useRef<ViewNode>(null);
  const ownRects = useBoardRects();
  const rects = boardRects ?? ownRects;
  const joinedPileRef = useJoinedRef(pileRef, rects.registerPlace({ kind: 'drawPile' }));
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

  // The top waste card on its way back under the draw pile, after a draw is undone.
  const undrawnCardId = travels.find(
    (travel) => travel.to.kind === 'drawPile' && travel.from.kind === 'card',
  )?.cardIds[0];

  const pileRow = (
    <View testID="pile-row" style={[styles.pileRow, boardSides]}>
      {/* First, so a drawn card starts its turn on top of it. A zIndex on the waste pile would
          reach out of this row, over the dragged card. */}
      <View ref={joinedPileRef} collapsable={false}>
        <DrawPile
          remainingCount={viewModel.drawPile.remainingCount}
          canDraw={viewModel.drawPile.canDraw}
          canRecycle={viewModel.drawPile.canRecycle}
          cardWidth={cardSize.width}
          cardHeight={cardSize.height}
          onDraw={commands.draw}
          onRecycle={commands.recycle}
        />
      </View>
      <View style={styles.wasteSlot}>
        <WastePile
          wastePile={viewModel.wastePile}
          cardWidth={cardSize.width}
          cardHeight={cardSize.height}
          onCardPress={onCardPress}
          drawnCardId={drawnCardId}
          undrawnCardId={undrawnCardId}
        />
      </View>
    </View>
  );

  const tableMotion = { phase, fromCentre };
  const boardEffects = useMemo(
    () => ({
      flyingCardIds: new Set(travels.flatMap((travel) => travel.cardIds)),
      hiddenSlots: new Set(
        travels.flatMap(({ hidesSlot }) => (hidesSlot === undefined ? [] : [hidesSlot])),
      ),
      pileWaiting,
      refusal,
      liftedCardIds: liftedCardIdsOf(viewModel),
    }),
    [travels, pileWaiting, refusal, viewModel],
  );

  // A won level is covered until the dialog opens; a tap on it opens the dialog at once.
  const shield =
    phase !== 'rest' ? (
      <Pressable
        testID="table-shield"
        onPress={dealing ? onDealt : undefined}
        style={StyleSheet.absoluteFill}
      />
    ) : win !== null ? (
      <Pressable testID="win-shield" onPress={skipWin} style={StyleSheet.absoluteFill} />
    ) : null;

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
      {travels.length > 0 && onTravelDone ? (
        <CardTravelLayer
          travels={travels}
          cardWidth={cardSize.width}
          cardHeight={cardSize.height}
          onTravelDone={onTravelDone}
        />
      ) : null}
      {win !== null && onWinDone ? (
        <WinBurst key={win.id} win={win} cardWidth={cardSize.width} onDone={onWinDone} />
      ) : null}
      {keyFlights.length > 0 && onKeyFlightDone ? (
        <KeyFlightLayer flights={keyFlights} onFlightDone={onKeyFlightDone} />
      ) : null}
    </>
  );

  return (
    <CardRectsProvider value={rects}>
      <TableMotionContext.Provider value={tableMotion}>
        <BoardEffectsContext.Provider value={boardEffects}>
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
              onScrollBeginDrag={onScroll}
              style={styles.board}
              contentContainerStyle={[styles.boardContent, boardSides]}
              showsVerticalScrollIndicator={false}
            >
              <Foundation
                slots={viewModel.foundationSlots}
                spacing={layout.foundation}
                boardPadding={sidePadding}
                cardWidth={cardSize.width}
                cardHeight={cardSize.height}
                onSlotPress={commands.pressFoundationSlot}
                scrollRef={foundationScrollRef}
                joinAnimation={joinAnimation}
                completeAnimation={completeAnimation}
                onCompletionDone={onCompletionDone}
              />
              <Tableau
                columns={viewModel.tableauColumns}
                cardWidth={cardSize.width}
                cardHeight={cardSize.height}
                columnGap={layout.columnGap}
                onCardPress={onCardPress}
                onColumnPress={commands.pressColumn}
                scrollRef={tableauScrollRef}
                joinAnimation={joinAnimation}
                dealKey={dealKey}
              />
            </ScrollView>
          </GameChrome>
        </BoardEffectsContext.Provider>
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
      paddingTop: spacing.sm,
      paddingBottom: spacing.md,
      gap: spacing.md,
    },
    pileRow: {
      flexDirection: 'row-reverse',
      alignItems: 'flex-start',
      gap: PILE_GAP,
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
