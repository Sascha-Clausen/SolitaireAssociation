import { render, screen, userEvent } from '@testing-library/react-native';
import { Dimensions } from 'react-native';
import { CONTROL_ICONS } from '@/presentation/icons/control-icons';
import { GameActionBar, type GameActionBarItem } from '@/presentation/components/game-action-bar';

function undoItem(overrides: Partial<GameActionBarItem> = {}): GameActionBarItem {
  return {
    id: 'undo',
    label: 'Undo',
    icon: CONTROL_ICONS.undo,
    onPress: jest.fn(),
    testID: 'undo-button',
    ...overrides,
  };
}

describe('GameActionBar', () => {
  const initial = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  afterEach(() => {
    Dimensions.set(initial);
  });

  it.each([
    [360, 12],
    [399, 12],
    [400, 24],
  ])('gives a button on a %i-wide window a side padding of %i', async (width, padding) => {
    const size = { width, height: 844, scale: 1, fontScale: 1 };
    Dimensions.set({ window: size, screen: size });

    await render(<GameActionBar items={[undoItem()]} />);

    expect(screen.getByTestId('undo-button')).toHaveStyle({ paddingHorizontal: padding });
  });

  it('renders nothing without items', async () => {
    await render(<GameActionBar items={[]} />);

    expect(screen.queryByTestId('game-action-bar')).toBeNull();
  });

  it('renders each item as a button', async () => {
    await render(
      <GameActionBar
        items={[undoItem(), undoItem({ id: 'hint', label: 'Hint', testID: 'hint-button' })]}
      />,
    );

    expect(screen.getByTestId('game-action-bar')).toBeOnTheScreen();
    expect(screen.getByTestId('hint-button')).toBeOnTheScreen();
    expect(screen.getByText('Undo')).toBeOnTheScreen();
  });

  it('calls onPress when tapped', async () => {
    const user = userEvent.setup();
    const item = undoItem();
    await render(<GameActionBar items={[item]} />);

    await user.press(screen.getByTestId('undo-button'));

    expect(item.onPress).toHaveBeenCalledTimes(1);
  });

  it('marks a disabled item and ignores taps on it', async () => {
    const user = userEvent.setup();
    const item = undoItem({ disabled: true });
    await render(<GameActionBar items={[item]} />);

    await user.press(screen.getByTestId('undo-button'));

    expect(screen.getByTestId('undo-button')).toBeDisabled();
    expect(item.onPress).not.toHaveBeenCalled();
  });

  it('fades a disabled item', async () => {
    const item = undoItem({ disabled: true });
    await render(<GameActionBar items={[item]} />);

    expect(screen.getByTestId('undo-button-content')).toHaveStyle({ opacity: 0.4 });
    expect(screen.getByTestId('undo-button')).not.toHaveStyle({ opacity: 0.4 });
  });

  it('blocks every item while blocked, without fading it', async () => {
    const user = userEvent.setup();
    const item = undoItem();
    await render(<GameActionBar items={[item]} blocked />);

    await user.press(screen.getByTestId('undo-button'));

    expect(item.onPress).not.toHaveBeenCalled();
    expect(screen.getByTestId('undo-button')).toBeDisabled();
    expect(screen.getByTestId('undo-button-content')).not.toHaveStyle({ opacity: 0.4 });
  });
});
