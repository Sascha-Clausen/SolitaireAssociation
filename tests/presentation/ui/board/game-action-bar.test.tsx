import { render, screen, userEvent } from '@testing-library/react-native';
import { CONTROL_ICONS } from '@/presentation/icons/control-icons';
import { GameActionBar, type GameActionBarItem } from '@/presentation/components/game-action-bar';

function undoItem(overrides: Partial<GameActionBarItem> = {}): GameActionBarItem {
  return {
    id: 'undo',
    label: 'Undo',
    icon: CONTROL_ICONS.undo,
    onPress: jest.fn(),
    testID: 'undo-button',
    accessibilityHint: 'Takes back your last card move',
    ...overrides,
  };
}

describe('GameActionBar', () => {
  it('renders nothing without items', async () => {
    await render(<GameActionBar items={[]} />);

    expect(screen.queryByTestId('game-action-bar')).toBeNull();
  });

  it('renders each item as a labelled button', async () => {
    await render(
      <GameActionBar
        items={[undoItem(), undoItem({ id: 'hint', label: 'Hint', testID: 'hint-button' })]}
      />,
    );

    const undo = screen.getByTestId('undo-button');
    expect(screen.getByTestId('game-action-bar')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Undo' })).toBe(undo);
    expect(undo.props.accessibilityHint).toBe('Takes back your last card move');
    expect(screen.getByRole('button', { name: 'Hint' })).toBeOnTheScreen();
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

    expect(screen.getByTestId('undo-button')).toHaveStyle({ opacity: 0.4 });
  });

  it('blocks every item while blocked, without fading it', async () => {
    const user = userEvent.setup();
    const item = undoItem();
    await render(<GameActionBar items={[item]} blocked />);

    await user.press(screen.getByTestId('undo-button'));

    expect(item.onPress).not.toHaveBeenCalled();
    expect(screen.getByTestId('undo-button')).toBeDisabled();
    expect(screen.getByTestId('undo-button')).not.toHaveStyle({ opacity: 0.4 });
  });
});
