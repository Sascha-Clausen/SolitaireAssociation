import { render, screen } from '@testing-library/react-native';
import { FoundationSlotView } from '@/presentation/components/foundation-slot-view';
import { TableauColumnView } from '@/presentation/components/tableau-column-view';
import { WordCardView } from '@/presentation/components/word-card-view';
import type {
  FoundationSlotViewModel,
  TableauColumnViewModel,
} from '@/presentation/selectors/game-view-model';
import { DEFAULT_THEME } from '@/presentation/themes';
import { cardId } from '@tests/support/fixtures/engine';

const { colors } = DEFAULT_THEME;

const COLUMN: TableauColumnViewModel = {
  columnIndex: 1,
  cards: [
    {
      id: cardId('word-a'),
      kind: 'word',
      label: 'Tulip',
      faceUp: true,
      selected: false,
      draggable: false,
      dragStackCardIds: [],
    },
  ],
  isEmpty: false,
  topCardId: cardId('word-a'),
  validDestination: true,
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
  validDestination: true,
};

const ACTIVE_SLOT: FoundationSlotViewModel = {
  ...EMPTY_SLOT,
  isEmpty: false,
  categoryCardId: cardId('category-flowers'),
  categoryName: 'Flowers',
  requiredCount: 4,
  progressLabel: '0/4',
};

// Only the selected card is highlighted. Legal and illegal destinations show no ring.
describe('destination highlighting', () => {
  it('renders no ring on a valid tableau column', async () => {
    await render(<TableauColumnView column={COLUMN} cardWidth={60} cardHeight={84} />);

    expect(screen.queryByTestId('tableau-destination-1')).toBeNull();
  });

  it('renders no ring on a valid empty tableau column', async () => {
    await render(
      <TableauColumnView
        column={{ ...COLUMN, cards: [], isEmpty: true, topCardId: null }}
        cardWidth={60}
        cardHeight={84}
      />,
    );

    expect(screen.queryByTestId('tableau-destination-1')).toBeNull();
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

  it('renders no ring on a valid empty foundation slot', async () => {
    await render(<FoundationSlotView slot={EMPTY_SLOT} cardWidth={60} cardHeight={84} />);

    expect(screen.queryByTestId('foundation-destination-0')).toBeNull();
  });

  it('renders no ring on a valid active foundation slot', async () => {
    await render(<FoundationSlotView slot={ACTIVE_SLOT} cardWidth={60} cardHeight={84} />);

    expect(screen.queryByTestId('foundation-destination-0')).toBeNull();
  });

  it('raises the selected card and gives it the selection ring', async () => {
    await render(<WordCardView label="Tulip" width={60} height={84} selected testID="card" />);

    expect(screen.getByTestId('card')).toHaveStyle({
      borderColor: colors.selection,
      transform: [{ scale: 1.04 }],
    });
  });
});
