import { StyleSheet, View } from 'react-native';
import { CARD_BORDER, SELECTED_CARD_BORDER } from '../layout/card-layout';

export type SelectionRingProps = {
  /** The radius of the card it lies on. */
  readonly radius: number;
  readonly color: string;
  readonly testID?: string;
};

/**
 * The ring of a selected card. It lies over the card's own border instead of thickening it, so
 * selecting a card never changes the space its words are laid out in (`docs/ui.md` §7).
 */
export function SelectionRing({ radius, color, testID }: SelectionRingProps) {
  return (
    <View
      testID={testID}
      pointerEvents="none"
      style={[styles.ring, { borderColor: color, borderRadius: radius }]}
    />
  );
}

const styles = StyleSheet.create({
  ring: {
    position: 'absolute',
    // An absolute child is placed inside its parent's border.
    top: -CARD_BORDER,
    right: -CARD_BORDER,
    bottom: -CARD_BORDER,
    left: -CARD_BORDER,
    borderWidth: SELECTED_CARD_BORDER,
  },
});
