import { Pressable, StyleSheet, Text, View } from 'react-native';
import { largeCardScale } from '../layout/card-layout';
import { spacing } from '../theme';
import { placeRadius, useTheme, useThemedStyles, type Theme } from '../themes';
import { useStrings } from '../i18n/strings-context';
import { useBoardEffects } from './board-effects-context';
import { CardBack } from './card-back';
import { EmptyCardPlace } from './empty-card-place';
import { FadingCards } from './fading-cards';

export type DrawPileProps = {
  readonly remainingCount: number;
  readonly canDraw: boolean;
  readonly canRecycle: boolean;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onDraw?: () => void;
  readonly onRecycle?: () => void;
  readonly testID?: string;
};

/**
 * The draw pile, the only draw and recycle control. Tapping it draws; once it is empty, tapping it
 * recycles the waste pile. With both piles empty it is disabled.
 */
export function DrawPile({
  remainingCount,
  canDraw,
  canRecycle,
  cardWidth,
  cardHeight,
  onDraw,
  onRecycle,
  testID,
}: DrawPileProps) {
  const strings = useStrings();
  const styles = useThemedStyles(makeStyles);
  const theme = useTheme();
  const shadowSize = {
    width: cardWidth,
    height: cardHeight,
    borderRadius: placeRadius(cardWidth, theme),
  };
  const countSize = { fontSize: Math.round(9 * largeCardScale(cardWidth)) };
  const showBack = remainingCount > 0;
  const recycles = !showBack && canRecycle;
  const enabled = showBack ? canDraw : canRecycle;
  // The flying cards are still on their way; the pile takes taps as usual.
  const { pileWaiting } = useBoardEffects();

  return (
    <View testID={testID ?? 'draw-pile'} style={styles.container}>
      <Pressable
        disabled={!enabled}
        onPress={showBack ? onDraw : onRecycle}
        testID="draw-pile-button"
        style={({ pressed }) => [
          styles.stack,
          { width: cardWidth, height: cardHeight },
          pressed && enabled ? styles.pressed : null,
        ]}
      >
        <FadingCards
          region="draw"
          placeholder={<EmptyCardPlace width={cardWidth} height={cardHeight} />}
        >
          {pileWaiting ? (
            <EmptyCardPlace width={cardWidth} height={cardHeight} />
          ) : showBack ? (
            <>
              <View style={[styles.shadowCard, shadowSize]} />
              <View style={[styles.shadowCard, styles.offsetCard, shadowSize]} />
              <CardBack width={cardWidth} height={cardHeight} />
            </>
          ) : (
            <EmptyCardPlace
              width={cardWidth}
              height={cardHeight}
              mark={recycles ? '↻' : undefined}
              markSize={Math.round(cardWidth * 0.45)}
              markTestID="draw-pile-recycle-icon"
            />
          )}
          {/* Wider than the card, so a long count stays on one line. */}
          <View pointerEvents="none" style={styles.countRow}>
            <View testID="draw-pile-count" style={styles.countBadge}>
              <Text numberOfLines={1} style={[styles.countText, countSize]}>
                {strings.game.cardsLeft(remainingCount)}
              </Text>
            </View>
          </View>
        </FadingCards>
      </Pressable>
    </View>
  );
}

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      alignItems: 'center',
    },
    stack: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    shadowCard: {
      position: 'absolute',
      backgroundColor: theme.colors.cardBack,
      opacity: 0.5,
    },
    offsetCard: {
      transform: [{ translateX: -2 }, { translateY: -2 }],
    },
    countRow: {
      position: 'absolute',
      bottom: -6,
      left: -spacing.md,
      right: -spacing.md,
      alignItems: 'center',
    },
    countBadge: {
      borderRadius: theme.radii.pill,
      backgroundColor: theme.colors.countBadge,
      borderWidth: 1,
      borderColor: theme.colors.countBadgeBorder,
      paddingHorizontal: spacing.xs,
      paddingVertical: 1,
    },
    countText: {
      color: theme.colors.countBadgeText,
      ...theme.fonts.bold,
    },
    pressed: {
      opacity: 0.8,
    },
  });
