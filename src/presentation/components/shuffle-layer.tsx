import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useStrings } from '../i18n/strings-context';
import { SHUFFLE_CARDS, SHUFFLE_ROUND_MS, shufflePose } from '../layout/shuffle-pose';
import { spacing } from '../theme';
import { useThemedStyles, type Theme } from '../themes';
import { CardBack } from './card-back';

export type ShuffleLayerProps = {
  readonly cardWidth: number;
  readonly cardHeight: number;
};

/**
 * A deck shuffling in the middle of the table while a level is searched for. The search blocks the
 * JavaScript thread, so one looping shared value drives it on the UI thread.
 */
export function ShuffleLayer({ cardWidth, cardHeight }: ShuffleLayerProps) {
  const strings = useStrings();
  const styles = useThemedStyles(makeStyles);
  const round = useSharedValue(0);

  useEffect(() => {
    round.set(
      withRepeat(
        withTiming(1, {
          duration: SHUFFLE_ROUND_MS,
          easing: Easing.linear,
          reduceMotion: ReduceMotion.Never,
        }),
        -1,
        false,
        undefined,
        ReduceMotion.Never,
      ),
    );
  }, [round]);

  return (
    <View testID="shuffle-layer" pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={styles.centred}>
        <View style={{ width: cardWidth, height: cardHeight }}>
          {Array.from({ length: SHUFFLE_CARDS }, (_, index) => (
            <ShuffleCard
              key={index}
              index={index}
              round={round}
              cardWidth={cardWidth}
              cardHeight={cardHeight}
            />
          ))}
        </View>
      </View>
      {/* Placed below the middle, so it does not shift the deck. */}
      <View style={[styles.textRow, { marginTop: cardHeight / 2 + spacing.lg }]}>
        <Text style={styles.text}>{strings.newLevel.busy}</Text>
      </View>
    </View>
  );
}

function ShuffleCard({
  index,
  round,
  cardWidth,
  cardHeight,
}: {
  readonly index: number;
  readonly round: SharedValue<number>;
  readonly cardWidth: number;
  readonly cardHeight: number;
}) {
  const style = useAnimatedStyle(() => {
    const { translateX, rotate } = shufflePose(round.get(), index, cardWidth);
    return { transform: [{ translateX }, { rotate: `${rotate}deg` }] };
  });

  return (
    <Animated.View style={[cardStyle, style]}>
      <CardBack width={cardWidth} height={cardHeight} />
    </Animated.View>
  );
}

const cardStyle = { position: 'absolute', left: 0, top: 0 } as const;

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    centred: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    textRow: {
      position: 'absolute',
      top: '50%',
      left: spacing.lg,
      right: spacing.lg,
      alignItems: 'center',
    },
    text: {
      color: theme.colors.textOnBackground,
      fontSize: 16,
      textAlign: 'center',
      ...theme.fonts.bold,
      ...theme.backgroundTextShadow,
    },
  });
