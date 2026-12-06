import type { ComponentProps } from 'react';
import { render, screen, userEvent } from '@testing-library/react-native';
import type { LevelSelectData } from '@/application/use-cases/load-level-select';
import { LevelSelectScreen } from '@/presentation/screens/level-select-screen';
import { selectLevelSelectViewModel } from '@/presentation/selectors/level-select-view-model';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const data: LevelSelectData = {
  levels: [
    { id: 'level-001', name: 'First Bloom', categoryCount: 3, moves: 80, completed: true },
    { id: 'level-002', name: 'Everyday Mix', categoryCount: 4, moves: 100, completed: false },
    { id: 'level-003', name: 'World Tour', categoryCount: 5, moves: 120, completed: false },
  ],
  completedLevelIds: ['level-001'],
  totalCount: 3,
  completedCount: 1,
  continueLevelId: 'level-002',
  continueLevelName: 'Everyday Mix',
};

const viewModel = selectLevelSelectViewModel(data);

const noop = () => undefined;

async function renderScreen(overrides: Partial<ComponentProps<typeof LevelSelectScreen>> = {}) {
  return render(
    <TestSafeArea>
      <LevelSelectScreen
        viewModel={viewModel}
        loading={false}
        error={null}
        onOpenLevel={noop}
        onContinue={noop}
        onHowToPlay={noop}
        onRetry={noop}
        {...overrides}
      />
    </TestSafeArea>,
  );
}

describe('LevelSelectScreen', () => {
  it('renders the level list, completion badges, and progress', async () => {
    await renderScreen();

    expect(screen.getByText('Choose a Level')).toBeTruthy();
    expect(screen.getByText('1 of 3 complete')).toBeTruthy();
    expect(screen.getByText('First Bloom')).toBeTruthy();
    expect(screen.getByText('Everyday Mix')).toBeTruthy();
    expect(screen.getByText('World Tour')).toBeTruthy();
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.getAllByText('Not started')).toHaveLength(2);
    expect(screen.getByText(/4 categories/)).toBeTruthy();
    expect(screen.getByText(/80 moves/)).toBeTruthy();
  });

  it('shows Continue for the active save and opens it', async () => {
    const user = userEvent.setup();
    const onContinue = jest.fn();

    await renderScreen({ onContinue });

    expect(screen.getByText('Continue')).toBeTruthy();
    expect(screen.getByText('Resume Everyday Mix')).toBeTruthy();
    await user.press(screen.getByTestId('continue-button'));
    expect(onContinue).toHaveBeenCalledWith('level-002');
  });

  it('opens a level from the list', async () => {
    const user = userEvent.setup();
    const onOpenLevel = jest.fn();

    await renderScreen({ onOpenLevel });

    await user.press(screen.getByTestId('level-item-level-003'));
    expect(onOpenLevel).toHaveBeenCalledWith('level-003');
  });

  it('opens the rules from the How to play button', async () => {
    const user = userEvent.setup();
    const onHowToPlay = jest.fn();

    await renderScreen({ onHowToPlay });

    await user.press(screen.getByTestId('how-to-play-button'));
    expect(onHowToPlay).toHaveBeenCalledTimes(1);
  });

  it('shows a loading state before the first load resolves', async () => {
    await renderScreen({ viewModel: null, loading: true });

    expect(screen.getByTestId('level-select-loading')).toBeTruthy();
    expect(screen.queryByTestId('level-list')).toBeNull();
  });

  it('shows an error state with a retry action', async () => {
    const user = userEvent.setup();
    const onRetry = jest.fn();

    await renderScreen({ viewModel: null, loading: false, error: 'storage unavailable', onRetry });

    expect(screen.getByTestId('level-select-error')).toBeTruthy();
    expect(screen.getByText('storage unavailable')).toBeTruthy();
    await user.press(screen.getByTestId('level-select-retry'));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('hides Continue when there is no active save', async () => {
    const withoutContinue = selectLevelSelectViewModel({ ...data, continueLevelId: null });

    await renderScreen({ viewModel: withoutContinue });

    expect(screen.queryByTestId('continue-button')).toBeNull();
  });
});
