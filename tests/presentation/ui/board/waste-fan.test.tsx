import { StyleSheet } from 'react-native';
import { render, screen, within } from '@testing-library/react-native';
import { unsafeCardId } from '@/domain/value-objects/card-id';
import { WastePile } from '@/presentation/components/waste-pile';
import { fitWordFontSize, wasteEdgeWidth } from '@/presentation/layout/card-layout';
import type {
  WasteCardViewModel,
  WastePileViewModel,
} from '@/presentation/selectors/game-view-model';
import { strings } from '@/presentation/strings';

const CARD_WIDTH = 45;
const CARD_HEIGHT = 63;
/** Covered faces may hold hidden nodes, so negative queries include hidden elements. */
const hidden = { includeHiddenElements: true } as const;

function wasteCard(
  id: string,
  label: string,
  isTop: boolean,
  kind: WasteCardViewModel['kind'] = 'word',
): WasteCardViewModel {
  return {
    id: unsafeCardId(id),
    kind,
    label,
    faceUp: true,
    selected: false,
    draggable: isTop,
    dragStackCardIds: isTop ? [unsafeCardId(id)] : [],
    isTop,
  };
}

const pile = (cards: readonly WasteCardViewModel[]): WastePileViewModel => ({
  cards,
  isEmpty: cards.length === 0,
  topCardId: cards.length > 0 ? cards[cards.length - 1].id : null,
});

const threeCards = pile([
  wasteCard('oldest', 'Screwdriver', false),
  wasteCard('middle', 'Flowers', false, 'category'),
  wasteCard('top', 'Rose', true),
]);

async function renderWaste(wastePile: WastePileViewModel = threeCards) {
  await render(<WastePile wastePile={wastePile} cardWidth={CARD_WIDTH} cardHeight={CARD_HEIGHT} />);
}

function marginWrapper(cardId: string) {
  let node: ReturnType<typeof screen.getByTestId> | null = screen.getByTestId(
    `waste-card-${cardId}`,
  );
  while (node) {
    const style = StyleSheet.flatten(node.props.style);
    if (style && 'marginRight' in style) return style;
    node = node.parent;
  }
  throw new Error('No fan wrapper above the card');
}

describe('WastePile upright fan', () => {
  it('writes no rotated strips: every waste card stands upright', async () => {
    await renderWaste();

    expect(screen.queryByTestId(/^waste-strip-/, hidden)).toBeNull();
  });

  it('shows the word only on the top card; covered cards are plain edges', async () => {
    await renderWaste();

    expect(
      within(screen.getByTestId('waste-card-oldest')).queryByText('Screwdriver', hidden),
    ).toBeNull();
    const middle = screen.getByTestId('waste-card-middle');
    expect(within(middle).queryByText('Flowers', hidden)).toBeNull();
    expect(within(middle).queryByText('CATEGORY', hidden)).toBeNull();
    const word = within(screen.getByTestId('waste-card-top')).getByText('Rose');
    expect(word.props.numberOfLines).toBe(1);
    expect(StyleSheet.flatten(word.props.style).fontSize).toBe(fitWordFontSize('Rose', CARD_WIDTH));
  });

  it('overlaps each newer card so the covered card shows only its plain edge', async () => {
    await renderWaste();

    const edge = wasteEdgeWidth(CARD_WIDTH);
    expect(marginWrapper('middle').marginRight).toBe(-(CARD_WIDTH - edge));
    expect(marginWrapper('top').marginRight).toBe(-(CARD_WIDTH - edge));
  });

  it('keeps the card labels for VoiceOver', async () => {
    await renderWaste();

    expect(screen.getByTestId('waste-card-oldest').props.accessibilityLabel).toBe(
      strings.game.wordCardLabel('Screwdriver'),
    );
    expect(screen.getByTestId('waste-card-middle').props.accessibilityLabel).toBe(
      strings.game.categoryCardLabel('Flowers'),
    );
  });

  it('shows the word count on the top category card but not on a covered one', async () => {
    const withCount = (card: WasteCardViewModel): WasteCardViewModel => ({
      ...card,
      wordCount: { current: 0, total: 4 },
    });
    await renderWaste(
      pile([
        wasteCard('oldest', 'Screwdriver', false),
        withCount(wasteCard('middle', 'Flowers', false, 'category')),
        withCount(wasteCard('top', 'Tools', true, 'category')),
      ]),
    );

    expect(screen.getAllByText('0 / 4')).toHaveLength(1);
    expect(within(screen.getByTestId('waste-card-top')).getByText('0 / 4')).toBeTruthy();
  });
});
