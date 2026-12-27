import { act, render, screen } from '@testing-library/react-native';
import { TableauColumnView } from '@/presentation/components/tableau-column-view';
import { DragProvider } from '@/presentation/drag/drag-context';
import type {
  CardViewModel,
  TableauColumnViewModel,
} from '@/presentation/selectors/game-view-model';
import { cardId } from '@tests/support/fixtures/engine';
import { TestSafeArea } from '@tests/support/ui/test-utils';

const faceDown: CardViewModel = {
  id: cardId('card'),
  kind: 'word',
  label: 'Secret',
  faceUp: false,
  selected: false,
  draggable: false,
  dragStackCardIds: [],
};
const uncovered: CardViewModel = {
  ...faceDown,
  faceUp: true,
  draggable: true,
  dragStackCardIds: [cardId('card')],
};
const locked: CardViewModel = {
  ...faceDown,
  lockMark: { role: 'lock', color: 'red' },
  locked: true,
  keyCount: { current: 0, total: 1 },
};

const columnOf = (card: CardViewModel): TableauColumnViewModel => ({
  columnIndex: 0,
  cards: [card],
  isEmpty: false,
  topCardId: card.id,
  validDestination: false,
  pulseKey: null,
  pulseCardIds: [],
});

const ui = (card: CardViewModel, dealKey = 0) => (
  <TestSafeArea>
    <DragProvider onDragStart={() => null} onDrop={async () => 'cancelled'}>
      <TableauColumnView column={columnOf(card)} cardWidth={60} cardHeight={84} dealKey={dealKey} />
    </DragProvider>
  </TestSafeArea>
);

afterEach(() => {
  jest.useRealTimers();
});

describe('a card turning over in its column (docs/game-rules.md §5.5)', () => {
  it.each([
    ['an uncovered card', faceDown],
    ['an opened lock', locked],
  ])('flips %s that becomes draggable, and then rests', async (_name, before) => {
    jest.useFakeTimers();
    const view = await render(ui(before));

    await view.rerender(ui(uncovered));

    expect(screen.getByTestId('card-flip-card')).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(400));
    expect(screen.queryByTestId('card-flip-card')).toBeNull();
  });

  it('turns back when an undo covers the card again', async () => {
    const view = await render(ui(uncovered));

    await view.rerender(ui(faceDown));

    expect(screen.getByTestId('card-flip-card')).toBeTruthy();
  });

  it('shows the resting side at once after a restart', async () => {
    const view = await render(ui(uncovered));

    await view.rerender(ui(faceDown, 1));

    expect(screen.queryByTestId('card-flip-card')).toBeNull();
  });

  it('does not flip a locked card that is covered again', async () => {
    const view = await render(ui(locked));

    await view.rerender(ui({ ...faceDown, lockMark: { role: 'lock', color: 'red' } }));

    expect(screen.queryByTestId('card-flip-card')).toBeNull();
  });
});
