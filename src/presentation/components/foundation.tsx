import { ScrollView, StyleSheet, View } from 'react-native';
import { calculateFoundationSpacing, cardLayout } from '../layout/card-layout';
import { useDrag, type ScrollRef } from '../drag/drag-context';
import type { CompleteAnimation, JoinAnimation } from '@/presentation/options/presentation-options';
import type { FoundationSlotViewModel } from '../selectors/game-view-model';
import { FoundationSlotView } from './foundation-slot-view';

export type FoundationProps = {
  readonly slots: readonly FoundationSlotViewModel[];
  readonly screenWidth: number;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onSlotPress?: (slotIndex: number) => void;
  readonly scrollRef?: ScrollRef;
  readonly joinAnimation?: JoinAnimation;
  readonly completeAnimation?: CompleteAnimation;
  readonly onCompletionDone?: (key: number) => void;
};

/**
 * The foundation row. Every slot is exactly one card in size. The slots are spread across the
 * full screen width, so the row breaks out of the board padding and reaches the screen edges.
 */
export function Foundation({
  slots,
  screenWidth,
  cardWidth,
  cardHeight,
  onSlotPress,
  scrollRef,
  joinAnimation,
  completeAnimation,
  onCompletionDone,
}: FoundationProps) {
  const { isDragging } = useDrag();
  const { gap, edge } = calculateFoundationSpacing(screenWidth, slots.length, cardWidth);

  return (
    <View testID="foundation" style={styles.wrapper}>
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
  wrapper: {
    marginHorizontal: -cardLayout.boardPadding,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    minWidth: '100%',
  },
});
