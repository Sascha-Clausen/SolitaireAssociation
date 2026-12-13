import { act, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo, Animated, Text } from 'react-native';
import { CardEnter } from '@/presentation/components/card-enter';
import { FeedbackBanner } from '@/presentation/components/feedback-banner';
import { TableauColumnView } from '@/presentation/components/tableau-column-view';
import { WastePile } from '@/presentation/components/waste-pile';
import { useReducedMotion } from '@/presentation/hooks/use-reduced-motion';
import type {
  TableauColumnViewModel,
  WastePileViewModel,
} from '@/presentation/selectors/game-view-model';
import { cardId } from '@tests/support/fixtures/engine';

afterEach(() => {
  jest.restoreAllMocks();
});

describe('CardEnter', () => {
  it('renders its children', async () => {
    await render(
      <CardEnter>
        <Text>Card</Text>
      </CardEnter>,
    );

    expect(screen.getByText('Card')).toBeOnTheScreen();
  });

  it('starts a timing animation on mount', async () => {
    const timing = jest.spyOn(Animated, 'timing');

    await render(
      <CardEnter>
        <Text>Card</Text>
      </CardEnter>,
    );

    expect(timing).toHaveBeenCalledTimes(1);
  });

  it('skips the animation when animate is false', async () => {
    const timing = jest.spyOn(Animated, 'timing');

    await render(
      <CardEnter animate={false}>
        <Text>Card</Text>
      </CardEnter>,
    );

    expect(timing).not.toHaveBeenCalled();
  });

  it('does not start an animation when animate later turns true', async () => {
    const timing = jest.spyOn(Animated, 'timing');
    const { rerender } = await render(
      <CardEnter animate={false}>
        <Text>Card</Text>
      </CardEnter>,
    );

    await rerender(
      <CardEnter animate>
        <Text>Card</Text>
      </CardEnter>,
    );

    expect(timing).not.toHaveBeenCalled();
  });
});

describe('FeedbackBanner', () => {
  it('fades in with one timing animation when it mounts with a message', async () => {
    const timing = jest.spyOn(Animated, 'timing');

    await render(<FeedbackBanner feedback={{ message: 'Not a match' }} />);

    expect(timing).toHaveBeenCalledTimes(1);
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 1 }));
  });

  it('renders nothing and starts no animation when feedback is null', async () => {
    const timing = jest.spyOn(Animated, 'timing');

    await render(<FeedbackBanner feedback={null} />);

    expect(screen.queryByTestId('feedback-banner')).not.toBeOnTheScreen();
    expect(timing).not.toHaveBeenCalled();
  });

  it('starts no timing animation and shows at full opacity under Reduce Motion', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockReturnValue({ remove: jest.fn() } as never);
    const timing = jest.spyOn(Animated, 'timing');
    const { rerender } = await render(<FeedbackBanner feedback={null} />);
    // Let useReducedMotion read the OS setting before the message arrives.
    await act(async () => {});
    timing.mockClear();

    await rerender(<FeedbackBanner feedback={{ message: 'Not a match' }} />);

    expect(timing).not.toHaveBeenCalled();
    expect(screen.getByTestId('feedback-banner')).toHaveStyle({ opacity: 1 });
  });

  it('keeps the old message on screen while it fades out, then removes the banner', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockReturnValue({ remove: jest.fn() } as never);
    let finish: ((result: { finished: boolean }) => void) | undefined;
    const timing = jest.spyOn(Animated, 'timing').mockImplementation(
      () =>
        ({
          start: (callback?: (result: { finished: boolean }) => void) => {
            finish = callback;
          },
          stop: jest.fn(),
          reset: jest.fn(),
        }) as never,
    );
    const { rerender } = await render(<FeedbackBanner feedback={{ message: 'Not a match' }} />);
    // Let useReducedMotion read the OS setting, then drop the fade-in call.
    await act(async () => {});
    timing.mockClear();

    await rerender(<FeedbackBanner feedback={null} />);

    expect(screen.getByText('Not a match')).toBeOnTheScreen();
    expect(timing).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ toValue: 0 }));

    await act(async () => finish?.({ finished: true }));

    expect(screen.queryByTestId('feedback-banner')).not.toBeOnTheScreen();
  });

  it('removes the banner at once with no timing animation under Reduce Motion', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockReturnValue({ remove: jest.fn() } as never);
    const timing = jest.spyOn(Animated, 'timing');
    const { rerender } = await render(<FeedbackBanner feedback={{ message: 'Not a match' }} />);
    // Let useReducedMotion read the OS setting before the message clears.
    await act(async () => {});
    timing.mockClear();

    await rerender(<FeedbackBanner feedback={null} />);

    expect(timing).not.toHaveBeenCalled();
    expect(screen.queryByTestId('feedback-banner')).not.toBeOnTheScreen();
  });
});

describe('useReducedMotion', () => {
  it('reads the OS reduce-motion setting', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockReturnValue({ remove: jest.fn() } as never);

    const { result } = await renderHook(() => useReducedMotion());

    await waitFor(() => expect(result.current).toBe(true));
  });

  it('reacts to reduce-motion changes', async () => {
    let listener: ((enabled: boolean) => void) | undefined;
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((
      _event: string,
      handler: (enabled: boolean) => void,
    ) => {
      listener = handler;
      return { remove: jest.fn() };
    }) as never);

    const { result } = await renderHook(() => useReducedMotion());
    await act(async () => listener?.(true));

    expect(result.current).toBe(true);
  });
});

describe('board card animations', () => {
  it('animates every card in a tableau column', async () => {
    const column: TableauColumnViewModel = {
      columnIndex: 0,
      cards: [
        {
          id: cardId('word-a'),
          kind: 'word',
          label: 'Rose',
          faceUp: true,
          selected: false,
          draggable: false,
          dragStackCardIds: [],
        },
        {
          id: cardId('word-b'),
          kind: 'word',
          label: 'Tulip',
          faceUp: true,
          selected: false,
          draggable: false,
          dragStackCardIds: [],
        },
      ],
      isEmpty: false,
      topCardId: cardId('word-b'),
      validDestination: false,
      pulseKey: null,
      pulseCardIds: [],
    };
    const timing = jest.spyOn(Animated, 'timing');

    await render(<TableauColumnView column={column} cardWidth={60} cardHeight={84} />);

    expect(timing).toHaveBeenCalledTimes(2);
  });

  it('animates only the top waste card', async () => {
    const wastePile: WastePileViewModel = {
      cards: [
        {
          id: cardId('word-a'),
          kind: 'word',
          label: 'Rose',
          faceUp: true,
          selected: false,
          draggable: false,
          dragStackCardIds: [],
          isTop: false,
        },
        {
          id: cardId('word-b'),
          kind: 'word',
          label: 'Tulip',
          faceUp: true,
          selected: false,
          draggable: false,
          dragStackCardIds: [],
          isTop: true,
        },
      ],
      isEmpty: false,
      topCardId: cardId('word-b'),
    };
    const timing = jest.spyOn(Animated, 'timing');

    await render(<WastePile wastePile={wastePile} cardWidth={60} cardHeight={84} />);

    expect(timing).toHaveBeenCalledTimes(1);
  });

  it('does not replay the entrance for the card uncovered when the top waste card is taken', async () => {
    const card = (id: string, label: string, isTop: boolean) => ({
      id: cardId(id),
      kind: 'word' as const,
      label,
      faceUp: true,
      selected: false,
      // As in the view model, only the top waste card is draggable.
      draggable: isTop,
      dragStackCardIds: isTop ? [cardId(id)] : [],
      isTop,
    });
    const pile = (cards: WastePileViewModel['cards']): WastePileViewModel => ({
      cards,
      isEmpty: false,
      topCardId: cards[cards.length - 1].id,
    });
    const timing = jest.spyOn(Animated, 'timing');
    const { rerender } = await render(
      <WastePile
        wastePile={pile([card('word-a', 'Rose', false), card('word-b', 'Tulip', true)])}
        cardWidth={60}
        cardHeight={84}
      />,
    );
    timing.mockClear();

    await rerender(
      <WastePile wastePile={pile([card('word-a', 'Rose', true)])} cardWidth={60} cardHeight={84} />,
    );

    expect(timing).not.toHaveBeenCalled();
  });
});
