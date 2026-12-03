import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { CardId } from '@/domain/value-objects/card-id';
import type { TableauColumnViewModel } from '../selectors/game-view-model';
import { strings } from '../strings';
import { colors, radii } from '../theme';
import { CardEnter } from './card-enter';
import { CardView } from './card-view';

export type TableauColumnViewProps = {
  readonly column: TableauColumnViewModel;
  readonly cardWidth: number;
  readonly cardHeight: number;
  readonly onCardPress?: (cardId: CardId) => void;
  readonly onColumnPress?: (columnIndex: number) => void;
  readonly testID?: string;
};

function cardOffset(cardHeight: number, faceUp: boolean): number {
  return Math.round(cardHeight * (faceUp ? 0.34 : 0.2));
}

/**
 * One tableau column. Cards overlap from bottom to top; the height grows with the column and
 * the board scrolls vertically when a column gets tall.
 */
export function TableauColumnView({
  column,
  cardWidth,
  cardHeight,
  onCardPress,
  onColumnPress,
  testID,
}: TableauColumnViewProps) {
  if (column.isEmpty) {
    return (
      <Pressable
        testID={testID ?? `tableau-column-${column.columnIndex}`}
        accessibilityLabel={`Empty tableau column ${column.columnIndex + 1}`}
        accessibilityRole={onColumnPress ? 'button' : undefined}
        accessibilityHint={column.validDestination ? strings.game.destinationHint : undefined}
        disabled={!onColumnPress}
        onPress={onColumnPress ? () => onColumnPress(column.columnIndex) : undefined}
        style={[
          styles.empty,
          { width: cardWidth, height: Math.round(cardHeight * 0.8), borderRadius: radii.md },
        ]}
      >
        <Text style={styles.emptyText}>+</Text>
        {column.validDestination ? (
          <View
            pointerEvents="none"
            testID={`tableau-destination-${column.columnIndex}`}
            style={styles.destination}
          />
        ) : null}
      </Pressable>
    );
  }

  return (
    <View
      testID={testID ?? `tableau-column-${column.columnIndex}`}
      style={[styles.column, { width: cardWidth }]}
    >
      {column.cards.map((card, index) => (
        <View
          key={card.id}
          style={{
            marginTop: index === 0 ? 0 : -cardOffset(cardHeight, card.faceUp),
          }}
        >
          <CardEnter>
            <CardView
              card={card}
              width={cardWidth}
              height={cardHeight}
              disabled={!card.faceUp}
              onPress={onCardPress}
              testID={`tableau-card-${card.id}`}
              accessibilityHint={column.validDestination ? strings.game.destinationHint : undefined}
            />
          </CardEnter>
        </View>
      ))}
      {column.validDestination ? (
        <View
          pointerEvents="none"
          testID={`tableau-destination-${column.columnIndex}`}
          style={styles.destination}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  column: {
    position: 'relative',
  },
  destination: {
    position: 'absolute',
    top: -2,
    right: -2,
    bottom: -2,
    left: -2,
    borderWidth: 2,
    borderColor: colors.gold,
    borderRadius: radii.md,
  },
  empty: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 255, 255, 0.32)',
    backgroundColor: 'rgba(0, 0, 0, 0.10)',
  },
  emptyText: {
    color: 'rgba(255, 255, 255, 0.55)',
    fontSize: 22,
    fontWeight: '700',
  },
});
