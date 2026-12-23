import { render, screen, within } from '@testing-library/react-native';
import { AppTitle } from '@/presentation/components/app-title';
import { STRINGS, StringsTableProvider } from '@/presentation/i18n/strings-context';
import { sunnyMeadowTheme } from '@/presentation/themes/sunny-meadow';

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

  it.each(['de', 'en'] as const)('greets in German under the name in %s', async (language) => {
    await render(
      <StringsTableProvider strings={STRINGS[language]}>
        <AppTitle />
      </StringsTableProvider>,
    );

    expect(screen.getByTestId('app-title-greeting')).toHaveTextContent('Hab dich lieb 🫶 — Sascha');
    expect(screen.getByTestId('app-title-greeting')).toHaveStyle(sunnyMeadowTheme.fonts.greeting);
  });

  it('shrinks the greeting on a narrow window instead of cutting off its end', async () => {
    await render(<AppTitle />);

    expect(screen.getByTestId('app-title-greeting')).toHaveProp('adjustsFontSizeToFit', true);
  });

  it('keeps the greeting outside the heading, so a screen reader reads it too', async () => {
    await render(<AppTitle />);

    expect(within(screen.getByTestId('app-title')).queryByTestId('app-title-greeting')).toBeNull();
  });
});
