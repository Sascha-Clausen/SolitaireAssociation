import { StyleSheet, View } from 'react-native';
import type { CardId } from '@/domain/value-objects/card-id';
import type { WastePileViewModel } from '../selectors/game-view-model';
import { DraggableCard } from '../drag/draggable-card';
import { useDrag } from '../drag/drag-context';
import { wasteEdgeWidth } from '../layout/card-layout';
import { cardRadius } from '../theme';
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
 * The waste pile as an upright fan, showing the newest three cards (the selector caps the list).
 * The newest (top) card is leftmost and is the only one that shows its word; each older card
 * peeks out to its right as a plain edge. Only the top card is pressable.
 */
export function WastePile({
  wastePile,
  cardWidth,
  cardHeight,
  onCardPress,
  testID,
}: WastePileProps) {
  const { isCarried } = useDrag();
  const overlap = cardWidth - wasteEdgeWidth(cardWidth);
  return (
    <View testID={testID ?? 'waste-pile'} style={styles.container}>
      {wastePile.isEmpty ? (
        <View
          accessible
          accessibilityLabel={strings.game.emptyWaste}
          style={[
            styles.empty,
            {
              width: cardWidth,
              height: cardHeight,
              borderRadius: cardRadius(cardWidth),
            },
          ]}
        />
      ) : (
        <View testID="waste-row" style={styles.row}>
          {wastePile.cards.map((card, index, cards) => {
            const above = cards[index + 1];
            // A covered card is a plain edge; while the card above is dragged it shows its face.
            const plainEdge = !card.isTop && !(above && isCarried(above.id));
            const content = (
              <CardView
                card={card}
                width={cardWidth}
                height={cardHeight}
                disabled={!card.isTop}
                onPress={card.isTop ? onCardPress : undefined}
                testID={`waste-card-${card.id}`}
                hidden={isCarried(card.id)}
                labelHidden={plainEdge}
              />
            );
            return (
              <View key={card.id} style={{ marginRight: index === 0 ? 0 : -overlap }}>
                {/* CardEnter sits outside the drag wrapper: the card under a taken top card turns
                    draggable, and that must not remount it and replay its entrance. */}
                <CardEnter animate={card.isTop}>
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
                </CardEnter>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexShrink: 1,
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
  row: {
    flexDirection: 'row-reverse',
    flexGrow: 1,
    alignItems: 'center',
  },
});
