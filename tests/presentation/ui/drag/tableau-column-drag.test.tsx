import { render } from '@testing-library/react-native';
import type { CardId } from '@/domain/value-objects/card-id';
import { TableauColumnView } from '@/presentation/components/tableau-column-view';
import { DraggableCard } from '@/presentation/drag/draggable-card';
import type {
  CardViewModel,
  TableauColumnViewModel,
} from '@/presentation/selectors/game-view-model';

jest.mock('@/presentation/drag/draggable-card', () => ({
  DraggableCard: jest.fn(({ children }: { children: unknown }) => children),
}));

const TULIP = 'word-flowers-tulip' as CardId;
const ROSE = 'word-flowers-rose' as CardId;

/** A flowers run: Tulip with Rose on top. Every card of the run carries the whole run. */
const runCard = (id: CardId, label: string): CardViewModel => ({
  id,
  kind: 'word',
  label,
  faceUp: true,
  selected: false,
  draggable: true,
  dragStackCardIds: [TULIP, ROSE],
});

const column: TableauColumnViewModel = {
  columnIndex: 0,
  cards: [runCard(TULIP, 'Tulip'), runCard(ROSE, 'Rose')],
  isEmpty: false,
  topCardId: ROSE,
  validDestination: false,
  pulseKey: null,
  pulseCardIds: [],
};

describe('TableauColumnView drag', () => {
  it('hands the top word of a run to its drag with the whole run and the grabbed position', async () => {
    await render(<TableauColumnView column={column} cardWidth={50} cardHeight={70} />);

    const roseCalls = jest
      .mocked(DraggableCard)
      .mock.calls.filter(([props]) => props.card.id === ROSE);
    const props = roseCalls[roseCalls.length - 1][0];
    expect(props.stackCards.map((card) => card.id)).toEqual([TULIP, ROSE]);
    expect(props.grabIndex).toBe(1);
  });
});
