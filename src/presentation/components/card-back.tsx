import { StyleSheet, View } from 'react-native';
import { colors, radii, shadows } from '../theme';

export type CardBackProps = {
  readonly width: number;
  readonly height: number;
  readonly testID?: string;
};

/**
 * The blue patterned card back. It draws its pattern with plain views so it needs no asset and
 * scales cleanly to the small 7-column layout.
 */
export function CardBack({ width, height, testID }: CardBackProps) {
  const radius = Math.max(radii.sm, Math.round(width * 0.12));
  const inset = Math.max(3, Math.round(width * 0.08));
  const diamond = Math.max(6, Math.round(width * 0.22));

  return (
    <View
      testID={testID}
      style={[styles.card, shadows.card, { width, height, borderRadius: radius }]}
    >
      <View
        style={[
          styles.innerBorder,
          {
            borderRadius: Math.max(radii.sm, radius - 2),
            margin: inset,
          },
        ]}
      >
        <View
          style={{
            width: diamond,
            height: diamond,
            backgroundColor: colors.cardBackPattern,
            transform: [{ rotate: '45deg' }],
            borderRadius: 2,
          }}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.cardBack,
    borderWidth: 1,
    borderColor: colors.cardBackPattern,
  },
  innerBorder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.cardBackPattern,
  },
});
