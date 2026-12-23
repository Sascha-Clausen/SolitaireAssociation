import { render, screen } from '@testing-library/react-native';
import { Greeting } from '@/presentation/components/greeting';
import { STRINGS, StringsTableProvider } from '@/presentation/i18n/strings-context';
import { sunnyMeadowTheme } from '@/presentation/themes/sunny-meadow';

describe('Greeting', () => {
  it.each(['de', 'en'] as const)('greets in German in %s', async (language) => {
    await render(
      <StringsTableProvider strings={STRINGS[language]}>
        <Greeting />
      </StringsTableProvider>,
    );

    expect(screen.getByTestId('greeting')).toHaveTextContent('Hab dich lieb 🫶 — Sascha');
  });

  it('is written in the script font, in the color of text on the background', async () => {
    await render(<Greeting />);

    expect(screen.getByTestId('greeting')).toHaveStyle({
      ...sunnyMeadowTheme.fonts.greeting,
      color: sunnyMeadowTheme.colors.textOnBackground,
    });
  });

  it('shrinks on a narrow window instead of cutting off its end', async () => {
    await render(<Greeting />);

    expect(screen.getByTestId('greeting')).toHaveProp('adjustsFontSizeToFit', true);
  });
});
