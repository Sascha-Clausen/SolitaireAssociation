import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';
import { CONTROL_ICONS } from '../icons/control-icons';
import { errorText } from '../i18n/error-text';
import { useStrings } from '../i18n/strings-context';
import { ConfirmModal } from '../components/confirm-modal';
import { SoundPressable } from '../components/sound-pressable';
import { GameOverlays } from '../components/game-overlays';
import { GameView } from '../components/game-view';
import { dragConfigOf } from '../drag/drag-config';
import type { ViewRef } from '../drag/drag-context';
import type { Rect } from '../drag/drop-zones';
import { useAppOptions } from '../hooks/use-app-options';
import { usePlayerSettings } from '../hooks/use-player-settings';
import { useGame } from '../hooks/use-game';

export type GameScreenProps = {
  readonly levelId: string;
  readonly onExit?: () => void;
  /** Called with the ID of a new level that has been generated; its save may still be running. */
  readonly onNewLevel?: (levelId: string) => void;
  readonly dragMeasure?: (ref: ViewRef) => Promise<Rect | null>;
};

/**
 * Thin game container: it owns navigation-adjacent UI state (menu and rules visibility), loads
 * the level through the application session, and hands a pure view model to `GameView`.
 */
export function GameScreen({ levelId, onExit, onNewLevel, dragMeasure }: GameScreenProps) {
  const strings = useStrings();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { board, commands, cues, newLevel } = useGame(levelId);
  const { phase, viewModel, error, canUndo } = board;
  const options = useAppOptions();
  const { dragHelpEnabled } = usePlayerSettings();
  const dragConfig = useMemo(
    () => dragConfigOf(options, dragHelpEnabled),
    [options, dragHelpEnabled],
  );
  const [menuVisible, setMenuVisible] = useState(false);
  const [rulesVisible, setRulesVisible] = useState(false);
  const [restartConfirmVisible, setRestartConfirmVisible] = useState(false);
  const [newLevelConfirmVisible, setNewLevelConfirmVisible] = useState(false);

  /** Restarting mid-level discards progress, so the menu and out-of-moves paths confirm first. */
  const requestRestart = () => {
    setMenuVisible(false);
    setRestartConfirmVisible(true);
  };

  const cancelRestart = () => setRestartConfirmVisible(false);

  const confirmRestart = () => {
    setRestartConfirmVisible(false);
    commands.restart();
  };

  /** Replay after completion has nothing left to lose, so it restarts immediately. */
  const handleReplay = () => {
    commands.restart();
  };

  /** A new level from the menu discards the game in progress, so it confirms first. */
  const requestNewLevel = () => {
    setMenuVisible(false);
    setNewLevelConfirmVisible(true);
  };

  const cancelNewLevel = () => {
    setNewLevelConfirmVisible(false);
    newLevel.clearError();
  };

  const startNewLevel = async () => {
    const newLevelId = await newLevel.create();
    if (newLevelId !== null) {
      setNewLevelConfirmVisible(false);
      onNewLevel?.(newLevelId);
    }
  };

  const handleNewLevel = () => {
    void startNewLevel();
  };

  const handleShowRules = () => {
    setMenuVisible(false);
    setRulesVisible(true);
  };

  if (phase === 'loading' || (phase === 'ready' && viewModel === null)) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.stateBox} testID="game-loading">
          <ActivityIndicator color={theme.colors.accent} size="large" />
          <Text style={styles.stateText}>{strings.game.loading}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'error' || viewModel === null) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.stateBox} testID="game-error">
          <Text style={styles.errorTitle}>{strings.game.errorTitle}</Text>
          <Text style={styles.errorBody}>
            {error === null ? strings.game.missingLevel : errorText(error, strings)}
          </Text>
          <View style={styles.errorActions}>
            <SoundPressable
              onPress={commands.reload}
              testID="game-retry"
              style={styles.primaryButton}
            >
              <Text style={styles.primaryText}>{strings.game.retry}</Text>
            </SoundPressable>
            <SoundPressable
              onPress={onExit}
              disabled={!onExit}
              testID="game-error-exit"
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryText}>{strings.game.back}</Text>
            </SoundPressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // Nothing lifts while a menu, dialog or end overlay covers the board.
  const dragBlocked =
    menuVisible ||
    rulesVisible ||
    restartConfirmVisible ||
    newLevelConfirmVisible ||
    viewModel.isLevelCompleted ||
    viewModel.isOutOfMoves;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <GameView
        viewModel={viewModel}
        joinAnimation={options.joinAnimation}
        completeAnimation={options.completeAnimation}
        onCompletionDone={cues.onCompletionDone}
        keyFlights={cues.keyFlights}
        onKeyFlightDone={cues.onKeyFlightDone}
        dealKey={cues.dealKey}
        dragBlocked={dragBlocked}
        onMenuPress={() => setMenuVisible(true)}
        onExit={onExit}
        feedback={cues.hint}
        celebration={cues.celebration}
        actions={[
          {
            id: 'undo',
            label: strings.game.undo,
            icon: CONTROL_ICONS.undo,
            disabled: !canUndo,
            onPress: commands.undo,
            testID: 'undo-button',
          },
          ...(viewModel.canSendBack
            ? [
                {
                  id: 'send-back',
                  label: strings.game.sendBack,
                  icon: CONTROL_ICONS.sendBack,
                  active: board.sendBackPicking,
                  onPress: commands.toggleSendBack,
                  testID: 'send-back-button',
                },
              ]
            : []),
        ]}
        onDraw={commands.draw}
        onRecycle={commands.recycle}
        onCardPress={commands.pressCard}
        onColumnPress={commands.pressColumn}
        onFoundationSlotPress={commands.pressFoundationSlot}
        drag={{
          onStart: commands.beginDrag,
          onDrop: commands.dropCard,
          onCancel: commands.cancelDrag,
          measure: dragMeasure,
          resetKey: levelId,
          config: dragConfig,
        }}
      />
      <GameOverlays
        viewModel={viewModel}
        menuVisible={menuVisible}
        rulesVisible={rulesVisible}
        associationCost={options.associationCost}
        onCloseMenu={() => setMenuVisible(false)}
        onShowRules={handleShowRules}
        onCloseRules={() => setRulesVisible(false)}
        onRestart={requestRestart}
        onReplay={handleReplay}
        onExit={onExit}
        onHome={onExit}
        onNewLevel={newLevel.available ? handleNewLevel : undefined}
        onMenuNewLevel={newLevel.available ? requestNewLevel : undefined}
        newLevelPending={newLevel.pending}
        newLevelError={newLevel.error}
        onGrantMoves={commands.grantMoves}
        onOutOfMovesUndo={canUndo ? commands.undo : undefined}
      />
      <ConfirmModal
        visible={restartConfirmVisible}
        title={strings.confirm.restartTitle}
        body={strings.confirm.restartBody}
        confirmLabel={strings.confirm.restartConfirm}
        cancelLabel={strings.confirm.restartCancel}
        onConfirm={confirmRestart}
        onCancel={cancelRestart}
        testID="restart-confirm-modal"
      />
      <ConfirmModal
        visible={newLevelConfirmVisible}
        title={strings.newLevel.confirmTitle}
        body={strings.newLevel.confirmBody}
        confirmLabel={
          newLevel.pending
            ? strings.newLevel.busy
            : newLevel.error !== null
              ? strings.newLevel.retry
              : strings.newLevel.label
        }
        cancelLabel={strings.newLevel.cancel}
        onConfirm={newLevel.pending ? undefined : handleNewLevel}
        onCancel={newLevel.pending ? undefined : cancelNewLevel}
        error={newLevel.error}
        testID="new-level-confirm-modal"
      />
    </SafeAreaView>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: 'transparent',
    },
    stateBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
      padding: spacing.xl,
    },
    stateText: {
      color: theme.colors.textOnBackgroundMuted,
      fontSize: 15,
      ...theme.backgroundTextShadow,
    },
    errorTitle: {
      color: theme.colors.textOnBackground,
      fontSize: 20,
      ...theme.fonts.heavy,
      textAlign: 'center',
      ...theme.backgroundTextShadow,
    },
    errorBody: {
      color: theme.colors.textOnBackgroundMuted,
      fontSize: 14,
      textAlign: 'center',
      ...theme.backgroundTextShadow,
    },
    errorActions: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    primaryButton: {
      borderRadius: theme.radii.md,
      backgroundColor: theme.colors.buttonPrimary,
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.md,
    },
    primaryText: {
      color: theme.colors.buttonPrimaryText,
      fontSize: 15,
      ...theme.fonts.bold,
    },
    secondaryButton: {
      borderRadius: theme.radii.md,
      borderWidth: 1,
      borderColor: theme.colors.panelHighlightBorder,
      paddingHorizontal: spacing.xl,
      paddingVertical: spacing.md,
      backgroundColor: theme.colors.backgroundButton,
    },
    secondaryText: {
      color: theme.colors.textOnBackground,
      fontSize: 15,
      ...theme.fonts.bold,
    },
  });
