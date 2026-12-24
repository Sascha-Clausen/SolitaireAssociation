import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { CARD_ASPECT_RATIO } from '../layout/card-layout';
import {
  OPENING_CARD_WIDTH,
  OPENING_CARDS,
  OPENING_MS,
  openingCardPose,
  openingTitlePose,
  screensOpacity,
} from '../layout/opening-pose';
import { spacing } from '../theme';
import { cardRadius, useTheme, useThemedStyles, type Theme } from '../themes';
import { AppTitle } from './app-title';
import { CardBack } from './card-back';

const CARD_HEIGHT = Math.round(OPENING_CARD_WIDTH * CARD_ASPECT_RATIO);

/**
 * The opening of the app (`docs/game-rules.md` §12.11): a fan of cards and the title over the
 * theme's background, then the screens fade in. The screens are mounted below from the start, so
 * they load meanwhile, and the wrapper stays afterwards, so they never remount.
 */
export function AppOpening({ children }: { readonly children: ReactNode }) {
  const [playing, setPlaying] = useState(true);
  const clock = useSharedValue(0);

  useEffect(() => {
    if (!playing) {
      clock.set(1);
      return;
    }
    clock.set(
      withTiming(1, {
        duration: OPENING_MS,
        easing: Easing.linear,
        reduceMotion: ReduceMotion.Never,
      }),
    );
    // A timer, not the animation's callback, so nothing can leave the app behind the opening.
    const timer = setTimeout(() => setPlaying(false), OPENING_MS);
    return () => clearTimeout(timer);
  }, [clock, playing]);

  const screensStyle = useAnimatedStyle(() => ({
    opacity: playing ? screensOpacity(clock.get()) : 1,
  }));

  return (
    <View style={styles.fill}>
      <Animated.View testID="opening-screens" style={[styles.fill, screensStyle]}>
        {children}
      </Animated.View>
      {playing ? <OpeningLayer clock={clock} onSkip={() => setPlaying(false)} /> : null}
    </View>
  );
}

/** Covers the hidden screens, so a tap ends the opening and never presses a button below. */
function OpeningLayer({
  clock,
  onSkip,
}: {
  readonly clock: SharedValue<number>;
  readonly onSkip: () => void;
}) {
  const layerStyle = useAnimatedStyle(() => ({ opacity: 1 - screensOpacity(clock.get()) }));
  const titleStyle = useAnimatedStyle(() => {
    const { opacity, translateY } = openingTitlePose(clock.get());
    return { opacity, transform: [{ translateY }] };
  });

  return (
    <Pressable testID="app-opening" onPress={onSkip} style={StyleSheet.absoluteFill}>
      <Animated.View pointerEvents="none" style={[styles.fill, layerStyle]}>
        <View style={styles.centred}>
          <View style={{ width: OPENING_CARD_WIDTH, height: CARD_HEIGHT }}>
            {Array.from({ length: OPENING_CARDS }, (_, index) => (
              <OpeningCard key={index} index={index} clock={clock} />
            ))}
          </View>
        </View>
        {/* Placed below the middle, so the fan stays where the system splash shows it. */}
        <Animated.View style={[styles.title, titleStyle]}>
          <AppTitle />
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

/** From the bottom of the fan: a card back, a category card and a word card. */
function OpeningCard({
  index,
  clock,
}: {
  readonly index: number;
  readonly clock: SharedValue<number>;
}) {
  const theme = useTheme();
  const themed = useThemedStyles(makeStyles);
  const style = useAnimatedStyle(() => {
    const { translateX, translateY, rotate } = openingCardPose(
      clock.get(),
      index,
      OPENING_CARD_WIDTH,
    );
    return { transform: [{ translateX }, { translateY }, { rotate: `${rotate}deg` }] };
  });

  return (
    <Animated.View testID={`opening-card-${index}`} style={[styles.card, style]}>
      {index === 0 ? (
        <CardBack width={OPENING_CARD_WIDTH} height={CARD_HEIGHT} />
      ) : (
        <View
          style={[
            themed.face,
            { borderRadius: cardRadius(OPENING_CARD_WIDTH, theme) },
            index === 1 ? themed.category : themed.word,
          ]}
        >
          {index === 2 ? <View style={themed.diamond} /> : null}
        </View>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centred: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  card: { position: 'absolute', left: 0, top: 0 },
  title: {
    position: 'absolute',
    top: '50%',
    left: spacing.lg,
    right: spacing.lg,
    marginTop: CARD_HEIGHT / 2,
  },
});

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    face: {
      width: OPENING_CARD_WIDTH,
      height: CARD_HEIGHT,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
    },
    category: {
      backgroundColor: theme.colors.categoryCard,
      borderColor: theme.colors.categoryCardBorder,
      ...theme.shadows.categoryCard,
    },
    word: {
      backgroundColor: theme.colors.cardFace,
      borderColor: theme.colors.cardFaceBorder,
      ...theme.shadows.card,
    },
    diamond: {
      width: OPENING_CARD_WIDTH * 0.3,
      height: OPENING_CARD_WIDTH * 0.3,
      borderRadius: 3,
      backgroundColor: theme.colors.cardBack,
      transform: [{ rotate: '45deg' }],
    },
  });
