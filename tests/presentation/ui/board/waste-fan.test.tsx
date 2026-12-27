import { renderHook } from '@testing-library/react-native';
import type { CardId } from '@/domain/value-objects/card-id';
import { useWasteFan } from '@/presentation/hooks/use-waste-fan';
import type {
  WasteCardViewModel,
  WastePileViewModel,
} from '@/presentation/selectors/game-view-model';
import { cardId } from '@tests/support/fixtures/engine';

const card = (id: string): WasteCardViewModel => ({
  id: cardId(id),
  kind: 'word',
  label: id,
  faceUp: true,
  selected: false,
  draggable: false,
  dragStackCardIds: [],
  isTop: false,
});

const pileOf = (...ids: string[]): WastePileViewModel => ({
  cards: ids.map(card),
  isEmpty: ids.length === 0,
  topCardId: ids.length === 0 ? null : cardId(ids[ids.length - 1]),
});

type Props = { pile: WastePileViewModel; undrawn: CardId | null };

describe('useWasteFan after an undone draw', () => {
  it('slides the fan closed around the card that shows again', async () => {
    const { result, rerender } = await renderHook(
      ({ pile, undrawn }: Props) => useWasteFan(pile, null, undrawn),
      {
        initialProps: {
          pile: pileOf('b', 'c', 'd'),
          undrawn: null as ReturnType<typeof cardId> | null,
        },
      },
    );

    await rerender({ pile: pileOf('a', 'b', 'c'), undrawn: cardId('d') });

    expect(result.current.returned).toBe(cardId('a'));
  });

  it('does not slide when no card shows again', async () => {
    const { result, rerender } = await renderHook(
      ({ pile, undrawn }: Props) => useWasteFan(pile, null, undrawn),
      {
        initialProps: { pile: pileOf('a', 'b'), undrawn: null as ReturnType<typeof cardId> | null },
      },
    );

    await rerender({ pile: pileOf('a'), undrawn: cardId('b') });

    expect(result.current.slide).toBeNull();
  });
});
