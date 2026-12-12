import { render, screen, userEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { CardBack } from '@/presentation/components/card-back';
import { CardView } from '@/presentation/components/card-view';
import { CategoryCardView } from '@/presentation/components/category-card-view';
import { WordCardView } from '@/presentation/components/word-card-view';
import type { CardViewModel } from '@/presentation/selectors/game-view-model';
import { colors } from '@/presentation/theme';
import { unsafeCardId } from '@/domain/value-objects/card-id';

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

  it('renders a word card and applies the selection ring', async () => {
    await render(<WordCardView label="Tulip" width={60} height={84} selected testID="word-card" />);

    expect(screen.getByText('Tulip')).toBeTruthy();
    expect(screen.getByTestId('word-card')).toHaveStyle({
      borderColor: colors.selection,
      borderWidth: 3,
      backgroundColor: colors.cardFace,
    });
  });

  it('uses the muted border when a word card is not selected', async () => {
    await render(<WordCardView label="Rose" width={60} height={84} testID="word-card" />);

    expect(screen.getByTestId('word-card')).toHaveStyle({
      borderColor: colors.cardFaceMuted,
      borderWidth: 1,
    });
  });

  it('clears the selection transform of a word card without leaving undefined styles', async () => {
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

  it('renders a yellow category card with its name', async () => {
    await render(
      <CategoryCardView label="Flowers" width={60} height={84} testID="category-card" />,
    );

    expect(screen.getByText('Flowers')).toBeTruthy();
    expect(screen.getByText('CATEGORY')).toBeTruthy();
    expect(screen.getByTestId('category-card')).toHaveStyle({
      backgroundColor: colors.categoryCard,
    });
  });

  it('clears the selection transform of a category card without leaving undefined styles', async () => {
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
    expect(screen.getByLabelText('Face-down card')).toBeOnTheScreen();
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

    it('shows current / total under a progress bar filled to that share', async () => {
      await render(<CardView card={category({ current: 2, total: 5 })} width={60} height={84} />);

      expect(screen.getByText('2 / 5')).toBeTruthy();
      expect(screen.getByTestId('card-category-fruit-word-count-fill')).toHaveStyle({
        width: '40%',
        backgroundColor: colors.cocoa,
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
});
