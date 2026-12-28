import { ScrollView, StyleSheet, View } from 'react-native';
import { CARD_SHADOW_ROOM, type FoundationSpacing } from '../layout/card-layout';
import { useDrag, type ScrollRef } from '../drag/drag-context';
import type { CompleteAnimation, JoinAnimation } from '@/presentation/options/presentation-options';
import type { FoundationSlotViewModel } from '../selectors/game-view-model';
import { FoundationSlotView } from './foundation-slot-view';

export type FoundationProps = {
  readonly slots: readonly FoundationSlotViewModel[];
  /** The space between the slots, and from the screen edges to the outer ones. */
  readonly spacing: FoundationSpacing;
  /** The side padding of the board, which the row breaks out of. */
  readonly boardPadding: number;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onSlotPress?: (slotIndex: number) => void;
  readonly scrollRef?: ScrollRef;
  readonly joinAnimation?: JoinAnimation;
  readonly completeAnimation?: CompleteAnimation;
  readonly onCompletionDone?: (key: number) => void;
};

/**
 * The foundation row. Every slot is exactly one card in size. The row breaks
 * out of the board padding and reaches the screen edges; `spacing` places the slots in it.
 */
export function Foundation({
  slots,
  spacing: { gap, edge },
  boardPadding,
  cardWidth,
  cardHeight,
  onSlotPress,
  scrollRef,
  joinAnimation,
  completeAnimation,
  onCompletionDone,
}: FoundationProps) {
  const { isDragging } = useDrag();

  return (
    <View testID="foundation" style={[styles.frame, { marginHorizontal: -boardPadding }]}>
      <ScrollView
        ref={scrollRef}
        testID="foundation-scroll"
        scrollEnabled={!isDragging}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.row, { gap, paddingHorizontal: edge }]}
      >
        {slots.map((slot) => (
          <FoundationSlotView
            key={slot.slotIndex}
            slot={slot}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            onPress={onSlotPress}
            clipRef={scrollRef}
            joinAnimation={joinAnimation}
            completeAnimation={completeAnimation}
            onCompletionDone={onCompletionDone}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // The scroll view clips its content, so it has room for the card shadows above and below.
  frame: {
    marginVertical: -CARD_SHADOW_ROOM,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    minWidth: '100%',
    paddingVertical: CARD_SHADOW_ROOM,
  },
});
