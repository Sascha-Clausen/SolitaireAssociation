import { render, screen, userEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { CardBack } from '@/presentation/components/card-back';
import { CardView } from '@/presentation/components/card-view';
import { CategoryCardView } from '@/presentation/components/category-card-view';
import { LockedCardView } from '@/presentation/components/locked-card-view';
import { WordCardView } from '@/presentation/components/word-card-view';
import { fitCardLabel, stripLabelWidth, textWidth } from '@/presentation/layout/card-label';
import {
  CARD_BORDER,
  cardLabelPadding,
  cardLineInset,
  categoryCardFontSize,
  SELECTION_RING_WIDTH,
  wordCardFontSize,
} from '@/presentation/layout/card-layout';
import type { CardViewModel } from '@/presentation/selectors/game-view-model';
import { DEFAULT_THEME } from '@/presentation/themes';
import { unsafeCardId } from '@/domain/value-objects/card-id';

const { colors } = DEFAULT_THEME;

/**
 * React Native's Fabric attribute diff turns an explicit `undefined` style value into `null`
 * and then runs the style processor on it. `processTransform(null)` throws
 * `Cannot read property 'forEach' of null` in development, so no card style may carry an
 * undefined value when the selection is cleared.
 */
function flattenedStyle(testID: string): Record<string, unknown> {
  return StyleSheet.flatten(screen.getByTestId(testID).props.style) as Record<string, unknown>;
}

describe('card views', () => {
  it('renders a blue patterned card back at the requested size', async () => {
    await render(<CardBack width={60} height={84} testID="card-back" />);

    expect(screen.getByTestId('card-back')).toHaveStyle({
      width: 60,
      height: 84,
      backgroundColor: colors.cardBack,
    });
  });

  it('renders a word card and applies the selection style', async () => {
    await render(<WordCardView label="Tulip" width={60} height={84} selected testID="word-card" />);

    expect(screen.getByText('Tulip')).toBeTruthy();
    expect(screen.getByTestId('word-card')).toHaveStyle({ backgroundColor: colors.cardFace });
    expect(screen.getByTestId('word-card-selection')).toHaveStyle({
      borderColor: colors.selection,
      borderWidth: 3,
    });
  });

  it.each([
    ['category', 'category-fruit-word-count'],
    ['lock', 'lock-key-count'],
  ])(
    'keeps the %s count pill on one line inside a 36-point card at the Largest font size',
    async (kind, pillID) => {
      const count = { current: 2, total: 5 };
      await render(
        kind === 'category' ? (
          <CategoryCardView
            label="Fruit"
            width={36}
            height={50}
            selected
            wordCount={count}
            testID="category-fruit"
          />
        ) : (
          <LockedCardView
            width={36}
            height={50}
            lockMark={{ role: 'lock', color: 'red' }}
            keyCount={count}
            testID="lock"
          />
        ),
      );

      const text = StyleSheet.flatten(screen.getByText('2 / 5').props.style);
      const pill = StyleSheet.flatten(screen.getByTestId(pillID).props.style);
      // Digits and the slash are at most 0.6 em wide in the card fonts, a space 0.26 em.
      const textWide = (3 * 0.6 + 2 * 0.26) * text.fontSize * 1.3;
      expect(screen.getByText('2 / 5')).toHaveProp('numberOfLines', 1);
      expect(textWide + pill.paddingHorizontal * 2).toBeLessThanOrEqual(36 - 2 * 3);
    },
  );

  it.each([
    ['word', WordCardView, colors.cardFaceLine],
    ['category', CategoryCardView, colors.categoryCardLine],
  ])('draws a fine line inside the edge of a %s card, face-up only', async (_kind, Card, color) => {
    const view = await render(<Card label="Rose" width={68} height={95} testID="card" />);

    // 3 points from the card's edge; an absolute child starts inside the 1-point border.
    expect(screen.getByTestId('card-face-line')).toHaveStyle({
      position: 'absolute',
      top: 2,
      right: 2,
      bottom: 2,
      left: 2,
      borderWidth: 1,
      borderColor: color,
    });
    expect(screen.getByTestId('card-face-line').props.pointerEvents).toBe('none');

    await view.rerender(<Card label="Rose" width={68} height={95} testID="card" faceUp={false} />);
    expect(screen.queryByTestId('card-face-line')).toBeNull();
  });

  it.each([36, 50, 51, 62, 68, 104, 200])(
    'keeps the line of a %i-point card clear of its words and its count',
    async (width) => {
      await render(
        <CategoryCardView
          label="Fruit"
          width={width}
          height={Math.round(width * 1.4)}
          wordCount={{ current: 2, total: 5 }}
          testID="card"
        />,
      );

      const innerEdge = cardLineInset(width) + 1;
      const besideTheWord = cardLabelPadding(width) + SELECTION_RING_WIDTH - innerEdge;
      const besideTheStripWord = (width - stripLabelWidth(width)) / 2 - innerEdge;
      expect(besideTheWord).toBeGreaterThanOrEqual(width < 51 ? 1 : 3);
      expect(besideTheStripWord).toBeGreaterThanOrEqual(width < 60 ? 1 : 3);
      const pill = StyleSheet.flatten(screen.getByTestId('card-word-count').props.style);
      expect(pill.bottom + CARD_BORDER).toBeGreaterThan(innerEdge);
    },
  );

  it('uses the muted border when a word card is not selected', async () => {
    await render(<WordCardView label="Rose" width={60} height={84} testID="word-card" />);

    expect(screen.getByTestId('word-card')).toHaveStyle({
      borderColor: colors.cardFaceBorder,
      borderWidth: 1,
    });
  });

  describe.each([
    ['word', WordCardView],
    ['category', CategoryCardView],
  ])('selecting a %s card', (_kind, Card) => {
    it('changes nothing but colour and stacking, so its size and text area stay the same', async () => {
      const layoutOf = () => {
        const { borderColor, zIndex, ...layout } = flattenedStyle('card');
        return { layout, label: screen.getByText('Eingänge').props };
      };
      const view = await render(<Card label="Eingänge" width={66} height={92} testID="card" />);
      const atRest = layoutOf();
      expect(screen.queryByTestId('card-selection')).toBeNull();

      await view.rerender(<Card label="Eingänge" width={66} height={92} testID="card" selected />);

      expect(layoutOf()).toEqual(atRest);
    });

    it('draws the ring over the card up to its outer edge, out of its layout and touches', async () => {
      await render(<Card label="Eingänge" width={66} height={92} testID="card" selected />);

      const ring = screen.getByTestId('card-selection');
      expect(ring).toHaveStyle({ position: 'absolute', borderWidth: 3 });
      // It starts inside the card's 1-point border, so it reaches out over it on every side.
      expect(screen.getByTestId('card')).toHaveStyle({ borderWidth: 1 });
      expect(ring).toHaveStyle({ top: -1, right: -1, bottom: -1, left: -1 });
      expect(flattenedStyle('card-selection').borderRadius).toBe(
        flattenedStyle('card').borderRadius,
      );
      expect(ring.props.pointerEvents).toBe('none');
    });
  });

  it('clears the selection of a word card without leaving undefined styles', async () => {
    const { rerender } = await render(
      <WordCardView label="Rose" width={60} height={84} selected testID="word-card" />,
    );
    await rerender(<WordCardView label="Rose" width={60} height={84} testID="word-card" />);

    const style = flattenedStyle('word-card');
    expect(style).not.toHaveProperty('transform');
    expect(Object.values(style)).not.toContain(undefined);
  });

  it('renders the card back for a face-down word card', async () => {
    await render(
      <WordCardView label="Rose" width={60} height={84} faceUp={false} testID="word-card" />,
    );

    expect(screen.queryByText('Rose')).toBeNull();
    expect(screen.getByTestId('word-card')).toBeTruthy();
  });

  it('renders a category card with its name', async () => {
    await render(
      <CategoryCardView label="Flowers" width={70} height={98} testID="category-card" />,
    );

    expect(screen.getByText('Flowers')).toBeTruthy();
    expect(screen.getByText('CATEGORY')).toBeTruthy();
    expect(screen.getByTestId('category-card')).toHaveStyle({
      backgroundColor: colors.categoryCard,
    });
  });

  it('draws its words at the fitted size, whatever font size is set on the phone', async () => {
    await render(
      <>
        <WordCardView label="Apple" width={104} height={146} />
        <WordCardView label="Pear" width={104} height={146} topStripHeight={35} />
        <CategoryCardView label="Flowers" width={104} height={146} />
      </>,
    );

    for (const text of ['Apple', 'Pear', 'Flowers', 'CATEGORY']) {
      expect(screen.getByText(text)).toHaveProp('allowFontScaling', false);
    }
  });

  it('keeps the CATEGORY kicker on one line, shrinking it when it does not fit', async () => {
    await render(<CategoryCardView label="Flowers" width={65} height={91} />);

    expect(screen.getByText('CATEGORY').props).toMatchObject({
      numberOfLines: 1,
      adjustsFontSizeToFit: true,
    });
  });

  it('leaves the CATEGORY kicker off a narrow category card', async () => {
    await render(<CategoryCardView label="Flowers" width={56} height={78} />);

    expect(screen.getByText('Flowers')).toBeTruthy();
    expect(screen.queryByText('CATEGORY')).toBeNull();
  });

  it('hides the stack mark with its card while the card is dragged', async () => {
    const card: CardViewModel = {
      id: unsafeCardId('category-flowers'),
      kind: 'category',
      label: 'Flowers',
      faceUp: true,
      selected: false,
      draggable: true,
      dragStackCardIds: [],
      wordCount: { current: 1, total: 2 },
      stackMark: true,
    };
    const { rerender } = await render(<CardView card={card} width={60} height={84} />);
    expect(screen.getByTestId('card-category-flowers-stack-mark')).toBeVisible();

    await rerender(<CardView card={card} width={60} height={84} hidden />);

    const mark = screen.getByTestId('card-category-flowers-stack-mark', {
      includeHiddenElements: true,
    });
    expect(mark).not.toBeVisible();
  });

  it('clears the selection of a category card without leaving undefined styles', async () => {
    const { rerender } = await render(
      <CategoryCardView label="Flowers" width={60} height={84} selected testID="category-card" />,
    );
    await rerender(
      <CategoryCardView label="Flowers" width={60} height={84} testID="category-card" />,
    );

    const style = flattenedStyle('category-card');
    expect(style).not.toHaveProperty('transform');
    expect(Object.values(style)).not.toContain(undefined);
  });

  it('forwards presses with the card id', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();

    await render(
      <WordCardView label="Tulip" width={60} height={84} onPress={onPress} testID="word-card" />,
    );
    await user.press(screen.getByTestId('word-card'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not call onPress when disabled', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();

    await render(
      <WordCardView
        label="Tulip"
        width={60}
        height={84}
        disabled
        onPress={onPress}
        testID="word-card"
      />,
    );
    await user.press(screen.getByTestId('word-card'));

    expect(onPress).not.toHaveBeenCalled();
  });

  it('hides a face-down category card behind the card back, like a word card', async () => {
    const buriedCategory: CardViewModel = {
      id: unsafeCardId('category-flowers'),
      kind: 'category',
      label: 'Flowers',
      faceUp: false,
      selected: false,
      draggable: false,
      dragStackCardIds: [],
    };

    await render(<CardView card={buriedCategory} width={60} height={84} />);

    expect(screen.queryByText('Flowers')).toBeNull();
    expect(screen.queryByText('CATEGORY')).toBeNull();
    expect(screen.getByTestId('card-category-flowers')).not.toHaveStyle({
      backgroundColor: colors.categoryCard,
    });
  });

  describe('word count', () => {
    const category = (wordCount: CardViewModel['wordCount']): CardViewModel => ({
      id: unsafeCardId('category-fruit'),
      kind: 'category',
      label: 'Fruit',
      faceUp: true,
      selected: false,
      draggable: false,
      dragStackCardIds: [],
      wordCount,
    });

    it('shows current / total in the theme pill on a face-up category card', async () => {
      await render(<CardView card={category({ current: 2, total: 5 })} width={60} height={84} />);

      expect(screen.getByText('2 / 5')).toBeTruthy();
      expect(screen.getByTestId('card-category-fruit-word-count')).toHaveStyle({
        backgroundColor: colors.wordCountPill,
      });
    });

    it('shows no count on a covered card that writes its label in its top strip', async () => {
      await render(
        <CardView
          card={category({ current: 0, total: 5 })}
          width={60}
          height={84}
          topStripHeight={14}
        />,
      );

      expect(screen.queryByText('0 / 5')).toBeNull();
    });

    it('shows no count when the face is left blank', async () => {
      await render(
        <CardView card={category({ current: 0, total: 5 })} width={60} height={84} labelHidden />,
      );

      expect(screen.queryByText('0 / 5')).toBeNull();
    });

    it('shows no count without a word count', async () => {
      await render(<CardView card={category(null)} width={60} height={84} />);

      expect(screen.queryByTestId('card-category-fruit-word-count')).toBeNull();
    });
  });

  describe('top strip label', () => {
    // Seestern shrinks on the face, Wal does not.
    it.each(['Seestern', 'Wal'])('draws %s as in the centre of a word card', async (label) => {
      const view = await render(<WordCardView label={label} width={72} height={101} />);
      const face = StyleSheet.flatten(screen.getByText(label).props.style);
      await view.rerender(
        <WordCardView label={label} width={72} height={101} topStripHeight={26} />,
      );
      const strip = StyleSheet.flatten(screen.getByText(label).props.style);

      expect(strip.fontSize).toBe(face.fontSize);
      expect(strip).toMatchObject(DEFAULT_THEME.fonts.medium);
    });

    it.each(['Insekten', 'Tools'])(
      'draws %s as in the centre of a category card',
      async (label) => {
        const view = await render(<CategoryCardView label={label} width={72} height={101} />);
        const face = StyleSheet.flatten(screen.getByText(label).props.style);
        await view.rerender(
          <CategoryCardView label={label} width={72} height={101} topStripHeight={26} />,
        );
        const strip = StyleSheet.flatten(screen.getByText(label).props.style);

        expect(strip.fontSize).toBe(face.fontSize);
        expect(strip).toMatchObject(DEFAULT_THEME.fonts.bold);
      },
    );

    it('draws a long word smaller in the strip of a word card, so that it shows whole', async () => {
      const { word: widths } = DEFAULT_THEME.cardLabelWidths;
      await render(<WordCardView label="Schneebesen" width={51} height={71} topStripHeight={20} />);
      const { fontSize } = StyleSheet.flatten(screen.getByText('Schneebesen').props.style);

      expect(textWidth('Schneebesen', fontSize as number, widths)).toBeCloseTo(stripLabelWidth(51));
    });

    it('draws a long name smaller in the strip of a category card, so that it shows whole', async () => {
      const { category: widths } = DEFAULT_THEME.cardLabelWidths;
      await render(
        <CategoryCardView label="Instruments" width={51} height={71} topStripHeight={20} />,
      );
      const { fontSize } = StyleSheet.flatten(screen.getByText('Instruments').props.style);

      expect(textWidth('Instruments', fontSize as number, widths)).toBeCloseTo(stripLabelWidth(51));
    });

    it('keeps the size of a long word when its card is selected', async () => {
      const card = (selected: boolean) => (
        <WordCardView
          label="Schneebesen"
          width={51}
          height={71}
          topStripHeight={20}
          selected={selected}
        />
      );
      const view = await render(card(false));
      const before = StyleSheet.flatten(screen.getByText('Schneebesen').props.style).fontSize;
      await view.rerender(card(true));

      expect(screen.getByText('Schneebesen')).toHaveStyle({ fontSize: before });
    });
  });

  describe('centred label', () => {
    it('splits a word card label at its split point at the fitted size', async () => {
      const fitted = fitCardLabel(
        'Screwdriver',
        51,
        wordCardFontSize(51),
        DEFAULT_THEME.cardLabelWidths.word,
      );

      await render(<WordCardView label="Screwdriver" width={51} height={71} testID="word-card" />);

      expect(screen.queryByText('Screw-\ndriver')).not.toBeNull();
      expect(screen.getByText('Screw-\ndriver')).toHaveStyle({ fontSize: fitted.fontSize });
    });

    it('splits a category name at its split point at the fitted size', async () => {
      const fitted = fitCardLabel(
        'Instruments',
        51,
        categoryCardFontSize(51),
        DEFAULT_THEME.cardLabelWidths.category,
      );

      await render(
        <CategoryCardView label="Instruments" width={51} height={71} testID="category-card" />,
      );

      expect(screen.queryByText('Instru-\nments')).not.toBeNull();
      expect(screen.getByText('Instru-\nments')).toHaveStyle({ fontSize: fitted.fontSize });
    });

    it('breaks a hyphenated word card label after its hyphen when it does not fit', async () => {
      await render(<WordCardView label="Flip-Flops" width={51} height={71} testID="word-card" />);

      expect(screen.queryByText('Flip-\nFlops')).not.toBeNull();
    });

    it('breaks a two-word category name between its words when it does not fit', async () => {
      await render(
        <CategoryCardView label="Wild Animals" width={51} height={71} testID="category-card" />,
      );

      expect(screen.queryByText('Wild\nAnimals')).not.toBeNull();
    });

    it('keeps a two-word category name on one line when it fits', async () => {
      await render(
        <CategoryCardView label="Wild Animals" width={200} height={280} testID="category-card" />,
      );

      expect(screen.queryByText('Wild Animals')).not.toBeNull();
    });

    it('shrinks a long category name, keeping the CATEGORY kicker at the base size', async () => {
      // No bank has this word, so it has no split point and stays whole.
      const fitted = fitCardLabel(
        'Mathematica',
        70,
        categoryCardFontSize(70),
        DEFAULT_THEME.cardLabelWidths.category,
      );

      await render(
        <CategoryCardView label="Mathematica" width={70} height={98} testID="category-card" />,
      );

      expect(screen.getByText('Mathematica')).toHaveStyle({ fontSize: fitted.fontSize });
      expect(screen.getByText('CATEGORY')).toHaveStyle({ fontSize: 8 });
    });
  });
});
