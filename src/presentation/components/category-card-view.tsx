import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { WordCount } from '../selectors/game-view-model';
import { tableauStripHeight } from '../layout/card-layout';
import { strings } from '../strings';
import { cardRadius, colors, fonts, raisedEdge, shadows } from '../theme';
import { FaceDownCardView } from './card-back';
import { CardTopStrip } from './card-top-strip';
import { WordCountBadge } from './word-count-badge';

export type CategoryCardViewProps = {
  readonly label: string;
  readonly width: number;
  readonly height: number;
  readonly faceUp?: boolean;
  readonly selected?: boolean;
  readonly disabled?: boolean;
  readonly onPress?: () => void;
  readonly testID?: string;
  readonly accessibilityLabel?: string;
  readonly accessibilityHint?: string;
  readonly style?: StyleProp<ViewStyle>;
  /** Leaves the face blank, for a covered card whose word is drawn elsewhere. */
  readonly labelHidden?: boolean;
  /** Writes the label on one line in a band this tall along the top, for a covered tableau card. */
  readonly topStripHeight?: number;
  /** The `current / total` pill, drawn only while the full face shows. */
  readonly wordCount?: WordCount | null;
  /** A new value pops the word-count pill (`docs/game-rules.md` §8.2). */
  readonly wordCountPopKey?: number | null;
  /** Draws the CATEGORY label as a ribbon across the top, as a placed foundation pile. */
  readonly ribbon?: boolean;
};

/** The corner radius of a card this wide. */
export function categoryCardRadius(width: number): number {
  return cardRadius(width);
}

/**
 * A honey category card: the name in Fredoka at the top, in the same band a word card uses, a
 * small CATEGORY label, and a progress bar with its count at the bottom. In a foundation slot the
 * label is a ribbon across the top instead (`ribbon`). A face-down category card renders the
 * shared card back, so a buried category stays hidden until it flips face-up.
 */
export function CategoryCardView({
  label,
  width,
  height,
  faceUp = true,
  selected = false,
  disabled = false,
  onPress,
  testID,
  accessibilityLabel,
  accessibilityHint,
  style,
  labelHidden = false,
  topStripHeight,
  wordCount,
  wordCountPopKey,
  ribbon = false,
}: CategoryCardViewProps) {
  if (!faceUp) {
    return (
      <FaceDownCardView
        width={width}
        height={height}
        disabled={disabled}
        onPress={onPress}
        testID={testID}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        style={style}
      />
    );
  }

  const radius = categoryCardRadius(width);
  const covered = topStripHeight !== undefined;
  const fullFace = !labelHidden && !covered;
  const kickerSize = Math.max(6, Math.round(width * 0.105));
  const kicker = (
    <Text
      style={[styles.kicker, { fontSize: kickerSize, letterSpacing: kickerSize * 0.12 }]}
      numberOfLines={1}
    >
      {strings.board.categoryKicker}
    </Text>
  );

  return (
    <Pressable
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={{ selected, disabled: disabled || !onPress }}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={[
        styles.card,
        shadows.card,
        raisedEdge(colors.honeyDeep),
        {
          width,
          height,
          borderRadius: radius,
          zIndex: selected ? 1 : 0,
        },
        selected ? styles.selected : null,
        style,
      ]}
    >
      {fullFace && ribbon ? (
        <View
          testID={testID ? `${testID}-ribbon` : undefined}
          style={[
            styles.ribbon,
            { borderTopLeftRadius: radius - 1, borderTopRightRadius: radius - 1 },
          ]}
        >
          {kicker}
        </View>
      ) : null}
      {labelHidden ? null : (
        <CardTopStrip
          label={label}
          cardWidth={width}
          height={topStripHeight ?? tableauStripHeight(width)}
          kind="category"
          cardTestID={covered ? testID : undefined}
        />
      )}
      {fullFace && !ribbon ? kicker : null}
      {wordCount && fullFace ? (
        <WordCountBadge
          wordCount={wordCount}
          cardWidth={width}
          popKey={wordCountPopKey}
          testID={testID ? `${testID}-word-count` : undefined}
        />
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.honey,
    borderWidth: 1,
    borderColor: colors.honeyEdge,
  },
  selected: {
    borderWidth: 3,
    borderColor: colors.selection,
    borderBottomColor: colors.selection,
    transform: [{ scale: 1.04 }],
  },
  ribbon: {
    alignItems: 'center',
    paddingVertical: 2,
    backgroundColor: colors.honeyEdge,
  },
  kicker: {
    color: colors.cocoaMuted,
    fontFamily: fonts.label,
    textAlign: 'center',
  },
});
