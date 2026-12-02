import { render, screen, userEvent } from '@testing-library/react-native';
import { CardBack } from '@/presentation/components/card-back';
import { CategoryCardView } from '@/presentation/components/category-card-view';
import { WordCardView } from '@/presentation/components/word-card-view';
import { colors } from '@/presentation/theme';

describe('card views', () => {
  it('renders a blue patterned card back at the requested size', async () => {
    await render(<CardBack width={60} height={84} testID="card-back" />);

    expect(screen.getByTestId('card-back')).toHaveStyle({
      width: 60,
      height: 84,
      backgroundColor: colors.cardBack,
    });
  });

  it('renders a word card and applies the gold selection style', async () => {
    await render(<WordCardView label="Tulip" width={60} height={84} selected testID="word-card" />);

    expect(screen.getByText('Tulip')).toBeTruthy();
    expect(screen.getByTestId('word-card')).toHaveStyle({
      borderColor: colors.gold,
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
});
