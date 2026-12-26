import type { ReactNode } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { STRIP_LABEL_PADDING } from '../layout/card-label';
import { useThemedStyles, type Theme } from '../themes';
import { TurningStrip, type CardWordTurn } from './word-turn-views';

export type CardTopStripProps = {
  readonly label: string;
  readonly height: number;
  /** The font of the card's centred label. */
  readonly font: TextStyle;
  /** The size the word is drawn at: never larger than the centred label, and fitted to one line. */
  readonly fontSize: number;
  /** The card's test ID; the strip appends `-strip`. */
  readonly cardTestID?: string;
  /** Set while the word slides between the card centre and this strip. */
  readonly turn?: CardWordTurn;
  /** Fades the word, for a covered card of a dragged run; `turn` wins over it. */
  readonly opacity?: SharedValue<number>;
};

/**
 * The label of a covered tableau card, on one line in the band along the top of the face that
 * the card above leaves showing. It keeps the font of the centred label, and its size unless the
 * word is too long for one line. The caller fits the size (`fitStripLabel`),
 * and the font size set on the phone does not change it (ADR-0058).
 */
export function CardTopStrip({
  label,
  height,
  font,
  fontSize,
  cardTestID,
  turn,
  opacity,
}: CardTopStripProps) {
  const styles = useThemedStyles(makeStyles);
  const testID = cardTestID ? `${cardTestID}-strip` : undefined;
  const word = (
    <Text
      numberOfLines={1}
      allowFontScaling={false}
      adjustsFontSizeToFit
      ellipsizeMode="tail"
      style={[styles.label, font, { fontSize }]}
    >
      {label}
    </Text>
  );
  if (turn) {
    // Out of the layout, so the centred word beside it stays in the middle of the face.
    return (
      <TurningStrip testID={testID} style={[styles.strip, styles.floating, { height }]} turn={turn}>
        {word}
      </TurningStrip>
    );
  }
  if (opacity) {
    return (
      <FadingStrip testID={testID} style={[styles.strip, { height }]} opacity={opacity}>
        {word}
      </FadingStrip>
    );
  }
  return (
    <View testID={testID} style={[styles.strip, { height }]}>
      {word}
    </View>
  );
}

/** Its own component, so the animated style hook is not conditional. */
function FadingStrip({
  testID,
  style,
  opacity,
  children,
}: {
  readonly testID?: string;
  readonly style: StyleProp<ViewStyle>;
  readonly opacity: SharedValue<number>;
  readonly children: ReactNode;
}) {
  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return (
    <Animated.View testID={testID} style={[style, fade]}>
      {children}
    </Animated.View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    strip: {
      alignSelf: 'stretch',
      justifyContent: 'center',
      paddingHorizontal: STRIP_LABEL_PADDING,
    },
    floating: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
    },
    label: {
      color: theme.colors.cardText,
      textAlign: 'center',
    },
  });
