import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { Foundation } from '@/presentation/components/foundation';
import { GameHeader } from '@/presentation/components/game-header';
import { Tableau } from '@/presentation/components/tableau';
import type {
  CardViewModel,
  FoundationSlotViewModel,
  TableauColumnViewModel,
} from '@/presentation/selectors/game-view-model';
import { cardId } from '@tests/support/fixtures/engine';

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
});

describe('screen sizes', () => {
  it('scrolls the tableau horizontally', async () => {
    await render(<Tableau columnGap={6} columns={[COLUMN]} cardWidth={60} cardHeight={84} />);

    expect(screen.getByTestId('tableau-scroll')).toHaveProp('horizontal', true);
  });

  it('centres the columns, for cards sized for more foundation slots than columns', async () => {
    await render(<Tableau columnGap={6} columns={[COLUMN]} cardWidth={60} cardHeight={84} />);

    const scroll = screen.getByTestId('tableau-scroll');
    expect(StyleSheet.flatten(scroll.props.contentContainerStyle)).toEqual(
      expect.objectContaining({ justifyContent: 'center' }),
    );
  });

  it('scrolls the foundation horizontally', async () => {
    await render(
      <Foundation
        slots={[EMPTY_SLOT]}
        spacing={{ gap: 20, edge: 10 }}
        boardPadding={12}
        cardWidth={60}
        cardHeight={84}
      />,
    );

    expect(screen.getByTestId('foundation-scroll')).toHaveProp('horizontal', true);
  });
});
