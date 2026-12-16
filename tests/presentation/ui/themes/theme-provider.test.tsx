import { render, screen, waitFor, within } from '@testing-library/react-native';
import { isLoaded, loadAsync } from 'expo-font';
import { Text } from 'react-native';
import { classicFeltTheme } from '@/presentation/themes/classic-felt';
import { SYSTEM_CARD_LABEL_WIDTHS } from '@/presentation/themes/system-fonts';
import { sunnyMeadowTheme } from '@/presentation/themes/sunny-meadow';
import {
  DEFAULT_THEME,
  ThemeBackground,
  ThemedScreen,
  ThemeProvider,
  useTheme,
  useThemedStyles,
  type Theme,
} from '@/presentation/themes';

jest.mock('expo-font', () => ({
  isLoaded: jest.fn(() => false),
  loadAsync: jest.fn(() => Promise.resolve()),
}));

const mockedIsLoaded = isLoaded as jest.Mock;
const mockedLoadAsync = loadAsync as jest.Mock;

beforeEach(() => {
  mockedIsLoaded.mockReset().mockReturnValue(false);
  mockedLoadAsync.mockReset().mockResolvedValue(undefined);
});

let probedTheme: Theme | undefined;

function Probe() {
  const theme = useTheme();
  probedTheme = theme;
  return (
    <Text testID="probe" style={theme.fonts.bold}>
      {theme.id}
    </Text>
  );
}

const makeStyles = (theme: Theme) => ({ face: { backgroundColor: theme.colors.cardFace } });

function StyledProbe() {
  const styles = useThemedStyles(makeStyles);
  return <Text testID="styled" style={styles.face} />;
}

describe('ThemeProvider', () => {
  it('gives the default theme outside a provider', async () => {
    await render(<Probe />);
    expect(screen.getByTestId('probe')).toHaveTextContent(DEFAULT_THEME.id);
  });

  it('hands its theme to the components below it', async () => {
    await render(
      <ThemeProvider theme={classicFeltTheme}>
        <Probe />
        <StyledProbe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveTextContent('classic-felt');
    expect(screen.getByTestId('styled')).toHaveStyle({
      backgroundColor: classicFeltTheme.colors.cardFace,
    });
  });

  it('uses the fallback fonts until the theme fonts load, then the theme fonts', async () => {
    let finish: () => void = () => undefined;
    mockedLoadAsync.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    await render(
      <ThemeProvider theme={sunnyMeadowTheme}>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveStyle({ fontWeight: '700' });
    expect(mockedLoadAsync).toHaveBeenCalledWith(sunnyMeadowTheme.fontAssets);

    finish();
    await waitFor(() =>
      expect(screen.getByTestId('probe')).toHaveStyle({ fontFamily: 'Nunito_800ExtraBold' }),
    );
  });

  it('fits card labels with the widths of the fonts that are drawn', async () => {
    let finish: () => void = () => undefined;
    mockedLoadAsync.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    await render(
      <ThemeProvider theme={sunnyMeadowTheme}>
        <Probe />
      </ThemeProvider>,
    );
    expect(probedTheme?.cardLabelWidths).toBe(SYSTEM_CARD_LABEL_WIDTHS);

    finish();
    await waitFor(() =>
      expect(probedTheme?.cardLabelWidths).toBe(sunnyMeadowTheme.cardLabelWidths),
    );
  });

  it('keeps the fallback fonts when the theme fonts fail to load', async () => {
    mockedLoadAsync.mockRejectedValue(new Error('offline'));
    await render(
      <ThemeProvider theme={sunnyMeadowTheme}>
        <Probe />
      </ThemeProvider>,
    );
    await waitFor(() => expect(mockedLoadAsync).toHaveBeenCalled());
    expect(screen.getByTestId('probe')).toHaveStyle({ fontWeight: '700' });
  });

  it('uses fonts that are already loaded at once, without loading them again', async () => {
    mockedIsLoaded.mockReturnValue(true);
    await render(
      <ThemeProvider theme={sunnyMeadowTheme}>
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByTestId('probe')).toHaveStyle({ fontFamily: 'Nunito_800ExtraBold' });
    expect(mockedLoadAsync).not.toHaveBeenCalled();
  });

  it.each([
    ['sunny-meadow', sunnyMeadowTheme],
    ['classic-felt', classicFeltTheme],
  ] as const)('draws the %s background behind the screens, ignoring touches', async (id, theme) => {
    await render(
      <ThemeProvider theme={theme}>
        <ThemeBackground />
      </ThemeProvider>,
    );
    expect(screen.getByTestId(`theme-background-${id}`)).toHaveProp('pointerEvents', 'none');
  });

  it('puts a screen on an opaque copy of the background, so the screen below never shows through', async () => {
    await render(
      <ThemeProvider theme={sunnyMeadowTheme}>
        <ThemedScreen>
          <Probe />
        </ThemedScreen>
      </ThemeProvider>,
    );
    const frame = screen.getByTestId('themed-screen');
    expect(frame).toHaveStyle({ backgroundColor: sunnyMeadowTheme.colors.screen });
    expect(within(frame).getByTestId('theme-background-sunny-meadow')).toBeTruthy();
    expect(within(frame).getByTestId('probe')).toBeTruthy();
  });
});
