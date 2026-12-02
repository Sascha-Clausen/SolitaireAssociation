import { render, screen } from '@testing-library/react-native';
import { FoundationSlotView } from '@/presentation/components/foundation-slot-view';
import { TableauColumnView } from '@/presentation/components/tableau-column-view';
import { WordCardView } from '@/presentation/components/word-card-view';
import type {
  FoundationSlotViewModel,
  TableauColumnViewModel,
} from '@/presentation/selectors/game-view-model';
import { cardId } from '../../fixtures/engine';

const COLUMN: TableauColumnViewModel = {
  columnIndex: 1,
  cards: [{ id: cardId('word-a'), kind: 'word', label: 'Tulip', faceUp: true, selected: false }],
  isEmpty: false,
  topCardId: cardId('word-a'),
  validDestination: true,
};

const EMPTY_SLOT: FoundationSlotViewModel = {
  slotIndex: 0,
  isEmpty: true,
  categoryCardId: null,
  categoryId: null,
  categoryName: null,
  words: [],
  assignedCount: 0,
  requiredCount: 0,
  progress: 0,
  progressLabel: 'Empty',
  validDestination: true,
};

describe('valid-destination indicators', () => {
  it('renders a destination ring on a valid tableau column', async () => {
    await render(<TableauColumnView column={COLUMN} cardWidth={60} cardHeight={84} />);

    expect(screen.getByTestId('tableau-destination-1')).toBeOnTheScreen();
  });

  it('renders no ring on a column that is not a destination', async () => {
    await render(
      <TableauColumnView
        column={{ ...COLUMN, validDestination: false }}
        cardWidth={60}
        cardHeight={84}
      />,
    );

    expect(screen.queryByTestId('tableau-destination-1')).toBeNull();
  });

  it('renders a destination ring on a valid foundation slot', async () => {
    await render(
      <FoundationSlotView slot={EMPTY_SLOT} slotWidth={90} cardWidth={60} cardHeight={84} />,
    );

    expect(screen.getByTestId('foundation-destination-0')).toBeOnTheScreen();
  });

  it('raises the selected card', async () => {
    await render(<WordCardView label="Tulip" width={60} height={84} selected testID="card" />);

    expect(screen.getByTestId('card')).toHaveStyle({ transform: [{ scale: 1.04 }] });
  });
});
