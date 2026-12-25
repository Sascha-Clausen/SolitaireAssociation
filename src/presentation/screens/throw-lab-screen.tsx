import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useBoardRects } from '../components/card-rects';
import { CardSplitProvider } from '../components/card-split-context';
import { GameView } from '../components/game-view';
import { ResetButton } from '../components/reset-button';
import { RoundIconButton } from '../components/round-icon-button';
import { SliderRow } from '../components/slider-row';
import { SwitchRow } from '../components/switch-row';
import { ThrowOverlay } from '../components/throw-overlay';
import { dragConfigOf } from '../drag/drag-config';
import type { ViewRef } from '../drag/drag-context';
import type { Rect } from '../drag/drop-zones';
import type { AimReport } from '../drag/throw-aim';
import { useAppOptions } from '../hooks/use-app-options';
import { useGame } from '../hooks/use-game';
import { useThrowLab } from '../hooks/use-throw-lab';
import { errorText } from '../i18n/error-text';
import { useStrings } from '../i18n/strings-context';
import { CONTROL_ICONS } from '../icons/control-icons';
import { ServicesProvider, useServices } from '../services-context';
import { spacing } from '../theme';
import { useTheme, useThemedStyles, type Theme } from '../themes';
import type { CardId } from '@/domain/value-objects/card-id';

/** How long a finished table stays before it is dealt again. */
export const PRACTICE_RESTART_MS = 1500;
/** How long the Copy button says that it copied. */
export const COPIED_MS = 2000;
/** How much the slow motion switch slows what happens after a release. */
export const SLOW_MOTION = 4;
/** The largest share of the window the sliders take. */
const PANEL_SHARE = 0.4;

export type ThrowLabScreenProps = {
  readonly onBack: () => void;
  readonly dragMeasure?: (ref: ViewRef) => Promise<Rect | null>;
};

/**
 * The Throw lab (`docs/game-rules.md` §12.4): the real board on a practice table that is never
 * saved, with sliders for the throw and a picture of each release. The screen's services are the
 * app's, except that its session is the practice one.
 */
export function ThrowLabScreen(props: ThrowLabScreenProps) {
  const services = useServices();
  // One object per services: a new one on every render would restart the session.
  const practice = useMemo(
    () => ({ ...services, createSession: services.createPracticeSession }),
    [services],
  );
  return (
    <ServicesProvider services={practice}>
      <ThrowLabTable {...props} />
    </ServicesProvider>
  );
}

function ThrowLabTable({ onBack, dragMeasure }: ThrowLabScreenProps) {
  const strings = useStrings();
  const theme = useTheme();
  const styles = useThemedStyles(makeStyles);
  const { height } = useWindowDimensions();
  const boardRects = useBoardRects();
  const { board, commands, cues } = useGame('practice', boardRects);
  const { phase, viewModel, error } = board;
  const lab = useThrowLab();
  const options = useAppOptions();
  const [slowMotion, setSlowMotion] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [report, setReport] = useState<AimReport | null>(null);
  const [copied, setCopied] = useState(false);

  // Drag help is on here whatever the player chose: without it nothing can be thrown.
  const dragConfig = useMemo(
    () => ({ ...dragConfigOf(options, true), slowdown: slowMotion ? SLOW_MOTION : 1 }),
    [options, slowMotion],
  );

  const completed = viewModel?.isLevelCompleted ?? false;
  const { restart, beginDrag } = commands;
  useEffect(() => {
    if (!completed) return undefined;
    const timer = setTimeout(() => {
      setReport(null);
      restart();
    }, PRACTICE_RESTART_MS);
    return () => clearTimeout(timer);
  }, [completed, restart]);

  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const startDrag = useCallback(
    (cardId: CardId) => {
      setReport(null);
      return beginDrag(cardId);
    },
    [beginDrag],
  );

  const clearReport = useCallback(() => setReport(null), []);

  const resetTable = () => {
    clearReport();
    restart();
  };

  const togglePanel = () => {
    // The table changes size, so the piles of the last release have moved.
    clearReport();
    setPanelOpen((open) => !open);
  };

  const copy = () => {
    void lab.copy().then(setCopied);
  };

  if (phase !== 'ready' || viewModel === null) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.stateBox} testID="throw-lab-state">
          <RoundIconButton icon={CONTROL_ICONS.back} onPress={onBack} testID="throw-lab-back" />
          {phase === 'error' && error !== null ? (
            <Text style={styles.stateText}>{errorText(error, strings)}</Text>
          ) : (
            <ActivityIndicator color={theme.colors.accent} size="large" />
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <CardSplitProvider scale={options.cardSplitScale}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <View style={styles.table}>
          <GameView
            viewModel={viewModel}
            boardRects={boardRects}
            // Also while they are closed, so the cards keep their size.
            reservedHeight={height * PANEL_SHARE}
            cues={{ ...cues, hint: cues.feedback }}
            commands={commands}
            joinAnimation={options.joinAnimation}
            completeAnimation={options.completeAnimation}
            onExit={onBack}
            actions={[
              {
                id: 'reset-table',
                label: strings.throwLab.resetTable,
                onPress: resetTable,
                testID: 'throw-lab-reset-table',
              },
              {
                id: 'sliders',
                label: strings.throwLab.sliders,
                active: panelOpen,
                onPress: togglePanel,
                testID: 'throw-lab-sliders',
              },
            ]}
            drag={{
              onStart: startDrag,
              onDrop: commands.dropCard,
              onCancel: commands.cancelDrag,
              onAim: setReport,
              onScroll: clearReport,
              measure: dragMeasure,
              config: dragConfig,
            }}
          />
        </View>
        {panelOpen ? (
          <ScrollView
            testID="throw-lab-panel"
            style={[styles.panel, { maxHeight: height * PANEL_SHARE }]}
            contentContainerStyle={styles.panelContent}
          >
            {lab.rows.map((row) => (
              <SliderRow
                key={row.key}
                label={row.label}
                valueText={row.valueText}
                value={row.value}
                min={row.min}
                max={row.max}
                step={row.step}
                onChange={(value) => lab.change(row.key, value)}
                testID={`throw-lab-${row.key}`}
              />
            ))}
            <SwitchRow
              label={strings.throwLab.slowMotion}
              valueText={slowMotion ? strings.throwLab.on : strings.throwLab.off}
              on={slowMotion}
              onPress={() => setSlowMotion((slow) => !slow)}
              testID="throw-lab-slow-motion"
            />
            <ResetButton
              label={copied ? strings.throwLab.copied : strings.throwLab.copy}
              onPress={copy}
              testID="throw-lab-copy"
            />
            <ResetButton
              label={strings.throwLab.reset}
              onPress={lab.reset}
              testID="throw-lab-reset"
            />
          </ScrollView>
        ) : null}
        <ThrowOverlay report={report} measure={dragMeasure} />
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
    table: {
      flex: 1,
    },
    panel: {
      flexGrow: 0,
      backgroundColor: theme.colors.screen,
    },
    panelContent: {
      padding: spacing.md,
      gap: spacing.sm,
    },
    stateBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.md,
      padding: spacing.xl,
    },
    stateText: {
      color: theme.colors.textOnBackground,
      fontSize: 15,
      textAlign: 'center',
      ...theme.backgroundTextShadow,
    },
  });
