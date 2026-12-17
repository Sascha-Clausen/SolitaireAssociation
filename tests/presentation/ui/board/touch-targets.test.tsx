import { render, screen } from '@testing-library/react-native';
import type { LevelSelectData } from '@/application/use-cases/load-level-select';
import { Foundation } from '@/presentation/components/foundation';
import { GameHeader } from '@/presentation/components/game-header';
import { Tableau } from '@/presentation/components/tableau';
import { LevelSelectScreen } from '@/presentation/screens/level-select-screen';
import type {
  CardViewModel,
  FoundationSlotViewModel,
  TableauColumnViewModel,
} from '@/presentation/selectors/game-view-model';
import { selectLevelSelectViewModel } from '@/presentation/selectors/level-select-view-model';
import { cardId } from '@tests/support/fixtures/engine';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const noop = () => undefined;

const WORD: CardViewModel = {
  id: cardId('word-flowers-tulip'),
  kind: 'word',
  label: 'Tulip',
  faceUp: true,
  selected: false,
  draggable: false,
  dragStackCardIds: [],
};

const COLUMN: TableauColumnViewModel = {
  columnIndex: 0,
  cards: [WORD],
  isEmpty: false,
  topCardId: WORD.id,
  validDestination: false,
  pulseKey: null,
  pulseCardIds: [],
};

const EMPTY_SLOT: FoundationSlotViewModel = {
  slotIndex: 0,
  isEmpty: true,
  categoryCardId: null,
  categoryId: null,
  categoryName: null,
  assignedCount: 0,
  requiredCount: 0,
  progressLabel: 'Empty',
  pulseKey: null,
  validDestination: false,
};

describe('touch targets', () => {
  it('gives header buttons a 44 pt touch target', async () => {
    await render(
      <GameHeader
        levelName="First Bloom"
        movesRemaining={7}
        completedCategories={0}
        totalCategories={3}
        onMenuPress={noop}
        onBackPress={noop}
      />,
    );

    expect(screen.getByTestId('game-back-button')).toHaveStyle({ width: 44, height: 44 });
    expect(screen.getByTestId('game-menu-button')).toHaveStyle({ width: 44, height: 44 });
  });

  it('gives level-select buttons a 44 pt touch target', async () => {
    const levelSelectData: LevelSelectData = {
      levels: [
        { id: 'level-001', name: 'First Bloom', categoryCount: 3, moves: 80, completed: false },
      ],
      completedLevelIds: [],
      totalCount: 1,
      completedCount: 0,
      continueLevelId: null,
      continueLevelName: null,
    };
    const props = {
      loading: false,
      onOpenLevel: noop,
      onContinue: noop,
      onHowToPlay: noop,
      onRetry: noop,
    };

    const errorView = await render(
      <TestSafeArea>
        <LevelSelectScreen viewModel={null} error="boom" {...props} />
      </TestSafeArea>,
    );
    expect(screen.getByTestId('level-select-retry')).toHaveStyle({ minHeight: 44 });
    await errorView.unmount();

    await render(
      <TestSafeArea>
        <LevelSelectScreen
          viewModel={selectLevelSelectViewModel(levelSelectData)}
          error={null}
          {...props}
        />
      </TestSafeArea>,
    );
    expect(screen.getByTestId('how-to-play-button')).toHaveStyle({ minHeight: 44 });
  });
});

describe('screen sizes', () => {
  it('scrolls the tableau horizontally', async () => {
    await render(<Tableau columns={[COLUMN]} cardWidth={60} cardHeight={84} />);

    expect(screen.getByTestId('tableau-scroll')).toHaveProp('horizontal', true);
  });

  it('scrolls the foundation horizontally', async () => {
    await render(
      <Foundation slots={[EMPTY_SLOT]} screenWidth={390} cardWidth={60} cardHeight={84} />,
    );

    expect(screen.getByTestId('foundation-scroll')).toHaveProp('horizontal', true);
  });
});
