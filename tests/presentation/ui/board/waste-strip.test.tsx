import { StyleSheet } from 'react-native';
import { render, screen, within } from '@testing-library/react-native';
import { unsafeCardId } from '@/domain/value-objects/card-id';
import { WastePile } from '@/presentation/components/waste-pile';
import { wasteStripFontSize, wasteStripWidth } from '@/presentation/layout/card-layout';
import type {
  WasteCardViewModel,
  WastePileViewModel,
} from '@/presentation/selectors/game-view-model';
import { strings } from '@/presentation/strings';

const CARD_WIDTH = 45;
const CARD_HEIGHT = 63;
/** The strip is hidden from screen readers, so queries must include hidden elements. */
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

describe('WastePile strips', () => {
  it('writes the word of each covered card down its strip, turned 90 degrees clockwise', async () => {
    await renderWaste();

    const strip = screen.getByTestId('waste-strip-oldest', hidden);
    expect(within(strip).getByText('Screwdriver', hidden)).toBeTruthy();
    expect(StyleSheet.flatten(strip.props.style).transform).toEqual([{ rotate: '90deg' }]);
    expect(
      within(screen.getByTestId('waste-strip-middle', hidden)).getByText('Flowers', hidden),
    ).toBeTruthy();
  });

  it('hides the horizontal word of each covered card, so only the rotated word shows', async () => {
    await renderWaste();

    const oldest = screen.getByTestId('waste-card-oldest');
    expect(within(oldest).queryByText('Screwdriver', hidden)).toBeNull();
    const middle = screen.getByTestId('waste-card-middle');
    expect(within(middle).queryByText('Flowers', hidden)).toBeNull();
    expect(within(middle).queryByText('CATEGORY', hidden)).toBeNull();
    expect(within(screen.getByTestId('waste-card-top')).getByText('Rose')).toBeTruthy();
  });

  it('gives the top card no strip', async () => {
    await renderWaste();

    expect(screen.queryByTestId('waste-strip-top', hidden)).toBeNull();
  });

  it('keeps the rotated word on one line, shrinking to 80% before it cuts off', async () => {
    await renderWaste();

    const text = within(screen.getByTestId('waste-strip-oldest', hidden)).getByText(
      'Screwdriver',
      hidden,
    );
    expect(text.props.numberOfLines).toBe(1);
    expect(text.props.adjustsFontSizeToFit).toBe(true);
    expect(text.props.minimumFontScale).toBe(0.8);
    expect(text.props.ellipsizeMode).toBe('tail');
    expect(StyleSheet.flatten(text.props.style).fontSize).toBe(
      wasteStripFontSize(wasteStripWidth(CARD_WIDTH)),
    );
  });

  it('overlaps each newer card so the covered card shows exactly the strip width', async () => {
    await renderWaste();

    const strip = wasteStripWidth(CARD_WIDTH);
    expect(marginWrapper('middle').marginRight).toBe(-(CARD_WIDTH - strip));
    expect(marginWrapper('top').marginRight).toBe(-(CARD_WIDTH - strip));
  });

  it('hides the rotated word from screen readers and keeps the card labels', async () => {
    await renderWaste();

    const strip = screen.getByTestId('waste-strip-oldest', hidden);
    expect(strip.props.accessibilityElementsHidden).toBe(true);
    expect(strip.props.importantForAccessibility).toBe('no-hide-descendants');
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
