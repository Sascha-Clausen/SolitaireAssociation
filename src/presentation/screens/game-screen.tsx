import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';
import { CONTROL_ICONS } from '../icons/control-icons';
import { errorText } from '../i18n/error-text';
import { useStrings } from '../i18n/strings-context';
import { useBoardRects } from '../components/card-rects';
import { CardSplitProvider } from '../components/card-split-context';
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
import { useHardwareBack } from '../hooks/use-hardware-back';
import { useHardwareBackSound } from '../hooks/use-hardware-back-sound';
import { useNewGameSearch } from '../hooks/use-new-game-search';
import { useTableMotion } from '../hooks/use-table-motion';
import { TABLE_AT_REST } from '../models/table-motion';
import type { NewGameRequest } from '../new-game/new-game-context';
import { selectEmptyTable } from '../selectors/empty-table-view-model';

export type GameScreenProps = {
  /** `null` for a new game: its level is searched for on this screen (ADR-0042). */
  readonly levelId: string | null;
  /** What to search for when there is no level yet. Read once, at mount. */
  readonly request?: NewGameRequest | null;
  /** True once the screen has finished sliding in; the deal waits for it. */
  readonly entered?: boolean;
  /** False once another screen is in front, also while this one slides out. */
  readonly focused?: boolean;
  readonly onExit?: () => void;
  /** Back was pressed while the first level of a new game was still searched for. */
  readonly onStartCancelled?: () => void;
  /** The first level of a new game could not be made. */
  readonly onStartFailed?: (cause: unknown) => void;
  readonly dragMeasure?: (ref: ViewRef) => Promise<Rect | null>;
};

/**
 * Thin game container: it owns navigation-adjacent UI state (menu and rules visibility), loads
 * the level through the application session, and hands a pure view model to `GameView`. It also
 * searches for the level of a new game and of New level, while the deck shuffles.
 */
export function GameScreen({
  levelId,
  request = null,
  entered = true,
  focused = true,
  onExit,
  onStartCancelled,
  onStartFailed,
  dragMeasure,
}: GameScreenProps) {
  const strings = useStrings();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  // New level opens the next level on this same screen.
  const [openLevelId, setOpenLevelId] = useState(levelId);
  // What the empty table is laid out for while a level is searched for.
  const [tableRequest, setTableRequest] = useState(request);
  const boardRects = useBoardRects();
  const { board, commands, cues, newLevel } = useGame(openLevelId, boardRects);
  const { phase, viewModel, error, canUndo } = board;
  const search = useNewGameSearch();
  // The new game was cancelled or failed; the screen only slides out now.
  const [leaving, setLeaving] = useState(false);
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
  const motion = useTableMotion({
    initial:
      levelId === null
        ? { phase: 'shuffling', kind: 'new', holding: true, fromCentre: false }
        : TABLE_AT_REST,
    ready: phase === 'ready' && viewModel !== null && entered,
  });
  const { reset: resetMotion, release: releaseMotion } = motion;
  const atRest = motion.phase === 'rest';
  /** True while a level is being searched for, or is about to be. */
  const searching = motion.holding && motion.kind === 'new';

  // A game that cannot be shown has nothing to deal.
  useEffect(() => {
    if (phase === 'error') {
      resetMotion();
    }
  }, [phase, resetMotion]);

  const showLevel = useCallback(
    (foundLevelId: string) => {
      setOpenLevelId(foundLevelId);
      releaseMotion();
    },
    [releaseMotion],
  );

  // The first level of a new game, searched for once.
  const { start: startSearch } = search;
  const startFailed = useRef(onStartFailed);
  useEffect(() => {
    startFailed.current = onStartFailed;
  }, [onStartFailed]);
  const [firstRequest] = useState(levelId === null ? request : null);
  useEffect(() => {
    if (firstRequest !== null) {
      startSearch(firstRequest, {
        onFound: showLevel,
        onFailed: (cause) => {
          setLeaving(true);
          startFailed.current?.(cause);
        },
      });
    }
  }, [firstRequest, startSearch, showLevel]);

  /** Fades the old cards, restarts the level and deals it again. */
  const dealAgain = () => {
    motion.fade('restart', () => {
      if (commands.restart()) {
        motion.release();
      } else {
        motion.reset();
      }
    });
  };

  /** Restarting mid-level discards progress, so the menu and out-of-moves paths confirm first. */
  const requestRestart = () => {
    setMenuVisible(false);
    setRestartConfirmVisible(true);
  };

  const cancelRestart = () => setRestartConfirmVisible(false);

  const confirmRestart = () => {
    setRestartConfirmVisible(false);
    dealAgain();
  };

  /** Replay after completion has nothing left to lose, so it restarts immediately. */
  const handleReplay = () => {
    dealAgain();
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

  /** Fades the board, shuffles and searches. `fromMenu`: a failure reopens the dialog. */
  const startNewLevel = (fromMenu: boolean) => {
    const difficulty = newLevel.begin();
    if (difficulty === null) {
      return;
    }
    const next: NewGameRequest = { mode: difficulty };
    const fading = motion.fade('new', () => {
      motion.shuffle();
      startSearch(next, {
        onFound: showLevel,
        onFailed: (cause) => {
          newLevel.end(cause);
          resetMotion();
          if (fromMenu) {
            setNewLevelConfirmVisible(true);
          }
        },
      });
    });
    // The win overlay still takes taps while it fades out: a restart may already have begun.
    if (!fading) {
      newLevel.end();
      return;
    }
    setNewLevelConfirmVisible(false);
    setTableRequest(next);
  };

  const handleShowRules = () => {
    setMenuVisible(false);
    setRulesVisible(true);
  };

  /** Back cancels a search instead of leaving the game. */
  const handleBack = () => {
    if (leaving) {
      return;
    }
    if (!searching) {
      onExit?.();
      return;
    }
    search.cancel();
    if (openLevelId === null) {
      setLeaving(true);
      onStartCancelled?.();
      return;
    }
    newLevel.end();
    resetMotion();
  };
  const cancelsSearch = searching && !leaving;
  useHardwareBack(cancelsSearch, handleBack);
  // `useHardwareBack` plays the sound itself, so only one of the two is active.
  useHardwareBackSound(focused && !cancelsSearch);
  const onBack = onExit || searching ? handleBack : undefined;

  // The table without a level, while the deck shuffles.
  const emptyTable =
    motion.phase === 'shuffling' && tableRequest !== null
      ? selectEmptyTable(tableRequest, strings)
      : null;
  const shown = emptyTable ?? viewModel;

  if (emptyTable === null && (phase === 'loading' || (phase === 'ready' && viewModel === null))) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.stateBox} testID="game-loading">
          <ActivityIndicator color={theme.colors.accent} size="large" />
          <Text style={styles.stateText}>{strings.game.loading}</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (phase === 'error' || shown === null) {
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

  // Nothing lifts while a menu, dialog or end overlay covers the board, or while it is dealt.
  const dragBlocked =
    !atRest ||
    menuVisible ||
    rulesVisible ||
    restartConfirmVisible ||
    newLevelConfirmVisible ||
    shown.isLevelCompleted ||
    shown.isOutOfMoves;

  // The dialog of a won level waits for the burst.
  const winning = atRest && cues.win !== null;
  // Menu is disabled while the old cards fade, and finishes a deal before it opens. It stays
  // disabled until the dialog of a win opens, because two modals must not open together.
  const openMenu = () => {
    motion.finish();
    setMenuVisible(true);
  };
  const menuAvailable = (atRest || motion.phase === 'dealing') && !winning;

  return (
    <CardSplitProvider scale={options.cardSplitScale}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <GameView
          viewModel={shown}
          boardRects={boardRects}
          cues={atRest ? cues : { ...cues, hint: null, celebration: null }}
          commands={commands}
          pending={emptyTable !== null}
          joinAnimation={options.joinAnimation}
          completeAnimation={options.completeAnimation}
          dragBlocked={dragBlocked}
          motion={{ phase: motion.phase, fromCentre: motion.fromCentre, onDealt: motion.finish }}
          onMenuPress={menuAvailable ? openMenu : undefined}
          onExit={onBack}
          actions={[
            {
              id: 'undo',
              label: strings.game.undo,
              icon: CONTROL_ICONS.undo,
              disabled: !canUndo || emptyTable !== null,
              onPress: commands.undo,
              testID: 'undo-button',
            },
            ...(shown.canSendBack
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
          drag={{
            onStart: commands.beginDrag,
            onDrop: commands.dropCard,
            onCancel: commands.cancelDrag,
            measure: dragMeasure,
            resetKey: openLevelId ?? undefined,
            config: dragConfig,
          }}
        />
        <GameOverlays
          viewModel={
            !atRest
              ? { ...shown, isLevelCompleted: false, isOutOfMoves: false }
              : winning
                ? { ...shown, isLevelCompleted: false }
                : shown
          }
          menuVisible={menuVisible}
          rulesVisible={rulesVisible}
          associationCost={options.associationCost}
          onCloseMenu={() => setMenuVisible(false)}
          onShowRules={handleShowRules}
          onCloseRules={() => setRulesVisible(false)}
          onRestart={requestRestart}
          onReplay={handleReplay}
          onExit={onBack}
          onHome={onBack}
          onNewLevel={newLevel.available ? () => startNewLevel(false) : undefined}
          onMenuNewLevel={newLevel.available ? requestNewLevel : undefined}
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
          confirmLabel={newLevel.error !== null ? strings.newLevel.retry : strings.newLevel.label}
          cancelLabel={strings.newLevel.cancel}
          onConfirm={() => startNewLevel(true)}
          onCancel={cancelNewLevel}
          error={newLevel.error}
          testID="new-level-confirm-modal"
        />
      </SafeAreaView>
    </CardSplitProvider>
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
