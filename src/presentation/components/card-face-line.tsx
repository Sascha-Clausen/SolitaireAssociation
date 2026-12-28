import { StyleSheet, View } from 'react-native';
import { CARD_BORDER, cardLineInset } from '../layout/card-layout';

export type CardFaceLineProps = {
  readonly cardWidth: number;
  /** The radius of the card it lies on. */
  readonly radius: number;
  readonly color: string;
};

/** The fine line around a card face, just inside its edge. It takes no space and no touches. */
export function CardFaceLine({ cardWidth, radius, color }: CardFaceLineProps) {
  const inset = cardLineInset(cardWidth);
  // An absolute child is placed inside its parent's border.
  const offset = inset - CARD_BORDER;
  return (
    <View
      testID="card-face-line"
      pointerEvents="none"
      style={[
        styles.line,
        {
          top: offset,
          right: offset,
          bottom: offset,
          left: offset,
          borderColor: color,
          borderRadius: radius - inset,
        },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  line: {
    position: 'absolute',
    borderWidth: 1,
  },
});
