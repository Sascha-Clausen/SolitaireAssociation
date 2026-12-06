import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { CardId } from '@/domain/value-objects/card-id';
import type { WastePileViewModel } from '../selectors/game-view-model';
import { DraggableCard } from '../drag/draggable-card';
import { useDrag } from '../drag/drag-context';
import { colors, radii, spacing, typography } from '../theme';
import { strings } from '../strings';
import { CardEnter } from './card-enter';
import { CardView } from './card-view';

export type WastePileProps = {
  readonly wastePile: WastePileViewModel;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onCardPress?: (cardId: CardId) => void;
  readonly testID?: string;
};

/**
 * The waste pile as a horizontally scrollable strip fanned to the left. The oldest card sits
 * beside the draw pile; each newer card is further left and overlaps the one before it, so the
 * newest (top) card is leftmost. Only the top card is pressable; older cards are visible for
 * context but inert.
 */
export function WastePile({
  wastePile,
  cardWidth,
  cardHeight,
  onCardPress,
  testID,
}: WastePileProps) {
  const { isDragging, isCarried } = useDrag();
  return (
    <View testID={testID ?? 'waste-pile'} style={styles.container}>
      <Text style={styles.label}>{strings.game.wastePile}</Text>
      {wastePile.isEmpty ? (
        <View
          style={[
            styles.empty,
            {
              width: cardWidth,
              height: cardHeight,
              borderRadius: radii.md,
            },
          ]}
        >
          <Text style={styles.emptyText}>{strings.game.emptyWaste}</Text>
        </View>
      ) : (
        <ScrollView
          testID="waste-scroll"
          scrollEnabled={!isDragging}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
        >
          {wastePile.cards.map((card, index) => {
            const content = (
              <CardEnter animate={card.isTop}>
                <CardView
                  card={card}
                  width={cardWidth}
                  height={cardHeight}
                  disabled={!card.isTop}
                  onPress={card.isTop ? onCardPress : undefined}
                  testID={`waste-card-${card.id}`}
                  hidden={isCarried(card.id)}
                />
              </CardEnter>
            );
            return (
              <View
                key={card.id}
                style={{ marginRight: index === 0 ? 0 : -Math.round(cardWidth * 0.62) }}
              >
                {card.draggable ? (
                  <DraggableCard
                    card={card}
                    stackCards={[card]}
                    cardWidth={cardWidth}
                    cardHeight={cardHeight}
                  >
                    {content}
                  </DraggableCard>
                ) : (
                  content
                )}
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexShrink: 1,
    gap: spacing.xs,
  },
  label: {
    alignSelf: 'flex-end',
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: typography.caption.fontSize,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  empty: {
    alignSelf: 'flex-end',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.32)',
    backgroundColor: 'rgba(0, 0, 0, 0.10)',
  },
  emptyText: {
    color: colors.textOnDark,
    opacity: 0.6,
    fontSize: 10,
    fontWeight: '600',
  },
  row: {
    flexDirection: 'row-reverse',
    flexGrow: 1,
    alignItems: 'center',
  },
});
