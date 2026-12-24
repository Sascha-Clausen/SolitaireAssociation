import { act, render, screen, userEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import { AppOpening } from '@/presentation/components/app-opening';
import { OPENING_MS } from '@/presentation/layout/opening-pose';

const advance = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

const renderOpening = (label = 'Start') =>
  render(
    <AppOpening>
      <Text>{label}</Text>
    </AppOpening>,
  );

describe('AppOpening', () => {
  it('shows three cards and the title over the hidden screens, then only the screens', async () => {
    await renderOpening();

    expect(screen.getAllByTestId(/^opening-card-\d$/)).toHaveLength(3);
    expect(screen.getByTestId('app-title')).toBeOnTheScreen();
    expect(screen.getByTestId('opening-screens')).toHaveAnimatedStyle({ opacity: 0 });

    await advance(OPENING_MS * 2);

    expect(screen.queryByTestId('app-opening')).toBeNull();
    expect(screen.getByText('Start')).toBeOnTheScreen();
    expect(screen.getByTestId('opening-screens')).toHaveAnimatedStyle({ opacity: 1 });
  });

  it('ends at once on a tap', async () => {
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
    await renderOpening();

    await user.press(screen.getByTestId('app-opening'));

    expect(screen.queryByTestId('app-opening')).toBeNull();
    await advance(50);
    expect(screen.getByTestId('opening-screens')).toHaveAnimatedStyle({ opacity: 1 });
  });

  it('plays once, not again when the screens change', async () => {
    const view = await renderOpening();
    await advance(OPENING_MS * 2);

    await view.rerender(
      <AppOpening>
        <Text>Settings</Text>
      </AppOpening>,
    );

    expect(screen.queryByTestId('app-opening')).toBeNull();
    expect(screen.getByText('Settings')).toBeOnTheScreen();
  });
});
