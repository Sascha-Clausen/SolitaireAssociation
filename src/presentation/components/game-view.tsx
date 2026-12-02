import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { CardId } from '@/domain/value-objects/card-id';
import { colors, spacing } from '../theme';
import { calculateCardSize, cardLayout } from '../layout/card-layout';
import type { GameViewModel } from '../selectors/game-view-model';
import { DrawPile } from './draw-pile';
import { CategoryCelebration, type CategoryCelebrationViewModel } from './category-celebration';
import { FeedbackBanner, type FeedbackViewModel } from './feedback-banner';
import { Foundation } from './foundation';
import { GameHeader } from './game-header';
import { LevelCompletedOverlay } from './level-completed-overlay';
import { MenuModal } from './menu-modal';
import { OutOfMovesOverlay } from './out-of-moves-overlay';
import { RulesModal } from './rules-modal';
import { Tableau } from './tableau';
import { WastePile } from './waste-pile';

export type GameViewProps = {
  readonly viewModel: GameViewModel;
  readonly feedback?: FeedbackViewModel | null;
  readonly celebration?: CategoryCelebrationViewModel | null;
  readonly hasNextLevel?: boolean;
  readonly menuVisible?: boolean;
  readonly rulesVisible?: boolean;
  readonly onMenuPress?: () => void;
  readonly onCloseMenu?: () => void;
  readonly onShowRules?: () => void;
  readonly onCloseRules?: () => void;
  readonly onRestart?: () => void;
  readonly onExit?: () => void;
  readonly onReplay?: () => void;
  readonly onNextLevel?: () => void;
  readonly onLevelSelect?: () => void;
  readonly onGrantMoves?: () => void;
  readonly onDraw?: () => void;
  readonly onRecycle?: () => void;
  readonly onCardPress?: (cardId: CardId) => void;
  readonly onColumnPress?: (columnIndex: number) => void;
  readonly onFoundationSlotPress?: (slotIndex: number) => void;
};

/**
 * The pure game board. It renders a view model and forwards taps; it holds no rules and no
 * domain state. All sizing is derived from the current window and the level's column count.
 */
export function GameView({
  viewModel,
  feedback = null,
  hasNextLevel = false,
  menuVisible = false,
  rulesVisible = false,
  onMenuPress,
  onCloseMenu,
  onShowRules,
  onCloseRules,
  onRestart,
  onExit,
  onReplay,
  onNextLevel,
  onLevelSelect,
  onGrantMoves,
  onDraw,
  onRecycle,
  onCardPress,
  onColumnPress,
  onFoundationSlotPress,
  celebration,
}: GameViewProps) {
  const { width: windowWidth } = useWindowDimensions();
  const columnCount = Math.max(1, viewModel.tableauColumns.length);
  const boardWidth = windowWidth - cardLayout.boardPadding * 2;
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

      <FeedbackBanner feedback={feedback} />

      <ScrollView
        style={styles.board}
        contentContainerStyle={styles.boardContent}
        showsVerticalScrollIndicator={false}
      >
        <Foundation
          slots={viewModel.foundationSlots}
          boardWidth={boardWidth}
          cardWidth={cardSize.width}
          cardHeight={cardSize.height}
          onSlotPress={onFoundationSlotPress}
        />
        <Tableau
          columns={viewModel.tableauColumns}
          cardWidth={cardSize.width}
          cardHeight={cardSize.height}
          onCardPress={onCardPress}
          onColumnPress={onColumnPress}
        />
      </ScrollView>

      <View style={styles.bottomBar}>
        <DrawPile
          remainingCount={viewModel.drawPile.remainingCount}
          canDraw={viewModel.drawPile.canDraw}
          canRecycle={viewModel.drawPile.canRecycle}
          cardWidth={cardSize.width}
          cardHeight={cardSize.height}
          onDraw={onDraw}
          onRecycle={onRecycle}
        />
        <View style={styles.wasteSlot}>
          <WastePile
            wastePile={viewModel.wastePile}
            cardWidth={cardSize.width}
            cardHeight={cardSize.height}
            onCardPress={onCardPress}
          />
        </View>
      </View>

      <CategoryCelebration key={celebration?.id ?? 'none'} celebration={celebration ?? null} />
      <MenuModal
        visible={menuVisible}
        onClose={onCloseMenu ?? (() => undefined)}
        onRestart={onRestart}
        onShowRules={onShowRules}
        onExit={onExit}
      />
      <RulesModal visible={rulesVisible} onClose={onCloseRules ?? (() => undefined)} />
      <LevelCompletedOverlay
        visible={viewModel.isLevelCompleted}
        levelName={viewModel.levelName}
        hasNextLevel={hasNextLevel}
        onNextLevel={onNextLevel}
        onReplay={onReplay}
        onLevelSelect={onLevelSelect}
      />
      <OutOfMovesOverlay
        visible={viewModel.isOutOfMoves}
        onGrantMoves={onGrantMoves}
        onRestart={onRestart}
        onLevelSelect={onLevelSelect}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.felt,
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
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingHorizontal: cardLayout.boardPadding,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    backgroundColor: colors.feltDark,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
  },
  wasteSlot: {
    flex: 1,
    minWidth: 0,
  },
});
