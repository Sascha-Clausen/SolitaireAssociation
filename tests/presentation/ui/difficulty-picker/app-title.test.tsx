import { render, screen, within } from '@testing-library/react-native';
import { AppTitle } from '@/presentation/components/app-title';

describe('AppTitle', () => {
  it('spells "Solitaire" as nine letter cards, with "Associations" under them', async () => {
    await render(<AppTitle />);

    const letters = screen.getAllByTestId(/^app-title-letter-\d+$/);
    expect(letters).toHaveLength(9);
    'Solitaire'.split('').forEach((letter, index) => {
      expect(within(letters[index]!).getByText(letter)).toBeOnTheScreen();
    });
    expect(screen.getByTestId('app-title-word')).toHaveTextContent('Associations');
  });

  it('is one heading with the whole name for a screen reader, not nine letters', async () => {
    await render(<AppTitle />);

    expect(screen.getByRole('header', { name: 'Solitaire Associations' })).toBe(
      screen.getByTestId('app-title'),
    );
  });
});
