import { act, render, screen, userEvent, within } from '@testing-library/react-native';
import { CardView } from '@/presentation/components/card-view';
import { LOCK_SHAPES } from '@/presentation/layout/lock-mark';
import type { CardViewModel } from '@/presentation/selectors/game-view-model';
import { cardId } from '@tests/support/fixtures/engine';

const base: CardViewModel = {
  id: cardId('card'),
  kind: 'word',
  label: 'Secret',
  faceUp: false,
  selected: false,
  draggable: false,
  dragStackCardIds: [],
};

const lockedCard: CardViewModel = {
  ...base,
  kind: 'category',
  label: 'Hidden category',
  lockMark: { role: 'lock', color: 'red' },
  locked: true,
  keyCount: { current: 1, total: 3 },
};

describe('lock marks and locked cards', () => {
  it.each([
    ['word', 'key'],
    ['word', 'lock'],
    ['category', 'key'],
    ['category', 'lock'],
  ] as const)('marks a face-down %s card that is a %s with its shape', async (kind, role) => {
    await render(
      <CardView
        card={{ ...base, kind, lockMark: { role, color: 'orange' } }}
        width={60}
        height={84}
        testID="card"
      />,
    );

    const mark = screen.getByTestId('card-back-lock-mark');
    expect(within(mark).getByText(LOCK_SHAPES.orange)).toBeTruthy();
    expect(screen.queryByText('Secret')).toBeNull();
  });

  it('shows no mark on a plain card back or a face-up card', async () => {
    await render(<CardView card={base} width={60} height={84} testID="plain" />);
    await render(
      <CardView card={{ ...base, faceUp: true }} width={60} height={84} testID="face-up" />,
    );

    expect(screen.queryByTestId('plain-back-lock-mark')).toBeNull();
    expect(screen.queryByTestId('face-up-back-lock-mark')).toBeNull();
    expect(screen.getByText('Secret')).toBeTruthy();
  });

  it('draws a locked card with its key count and hides the word', async () => {
    await render(<CardView card={lockedCard} width={60} height={84} testID="locked" />);

    expect(within(screen.getByTestId('locked')).getByText('1 / 3')).toBeTruthy();
    expect(within(screen.getByTestId('locked')).getByText(LOCK_SHAPES.red)).toBeTruthy();
    expect(screen.queryByText('Hidden category')).toBeNull();
  });

  it('forwards a tap on a locked card so the screen can hint', async () => {
    const onPress = jest.fn();
    await render(
      <CardView card={lockedCard} width={60} height={84} testID="locked" onPress={onPress} />,
    );

    await userEvent.press(screen.getByTestId('locked'));

    expect(onPress).toHaveBeenCalledWith('card');
  });

  it('flips to the face when the lock opens', async () => {
    const view = await render(<CardView card={lockedCard} width={60} height={84} testID="card" />);

    await act(async () => {
      view.rerender(
        <CardView
          card={{ ...base, kind: 'category', label: 'Opened', faceUp: true }}
          width={60}
          height={84}
          testID="card"
        />,
      );
    });

    expect(screen.getByText('Opened')).toBeTruthy();
    expect(screen.queryByText('1 / 3')).toBeNull();
    expect(screen.getByTestId('card-reveal')).toBeTruthy();
  });

  it('plays no flip when a card covers the locked card again', async () => {
    const view = await render(<CardView card={lockedCard} width={60} height={84} testID="card" />);

    await act(async () => {
      view.rerender(
        <CardView
          card={{ ...base, kind: 'category', lockMark: { role: 'lock', color: 'red' } }}
          width={60}
          height={84}
          testID="card"
        />,
      );
    });

    expect(screen.getByTestId('card-back-lock-mark')).toBeTruthy();
    expect(screen.queryByTestId('card-reveal')).toBeNull();
  });
});
