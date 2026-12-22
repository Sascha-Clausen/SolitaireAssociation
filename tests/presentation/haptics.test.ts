import * as Haptics from 'expo-haptics';
import { haptics } from '@/presentation/haptics';

const { Heavy, Light, Medium } = Haptics.ImpactFeedbackStyle;
const impact = Haptics.impactAsync as jest.Mock;
const selection = Haptics.selectionAsync as jest.Mock;
const notification = Haptics.notificationAsync as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
});

afterEach(() => {
  // Plays out a pending second pulse, so none leaks into the next test.
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
});

/** How long after the first pulse the second one comes. */
function intervalOf(haptic: 'success' | 'warning'): number {
  impact.mockClear();
  haptics[haptic]('strong');
  expect(impact).toHaveBeenCalledTimes(1);
  let elapsed = 0;
  while (impact.mock.calls.length < 2 && elapsed < 1000) {
    jest.advanceTimersByTime(1);
    elapsed += 1;
  }
  expect(impact.mock.calls).toEqual([[Heavy], [Heavy]]);
  return elapsed;
}

describe('haptics', () => {
  it('stays still at Off', () => {
    haptics.select('off');
    haptics.move('off');
    haptics.success('off');
    haptics.warning('off');
    jest.runAllTimers();

    expect(selection).not.toHaveBeenCalled();
    expect(impact).not.toHaveBeenCalled();
    expect(notification).not.toHaveBeenCalled();
  });

  it('fires the selection haptic at Light', () => {
    haptics.select('light');

    expect(selection).toHaveBeenCalledTimes(1);
    expect(impact).not.toHaveBeenCalled();
  });

  it('fires a light impact for a move at Light', () => {
    haptics.move('light');

    expect(impact.mock.calls).toEqual([[Light]]);
  });

  it('fires a medium impact for select and move at Medium', () => {
    haptics.select('medium');
    haptics.move('medium');

    expect(impact.mock.calls).toEqual([[Medium], [Medium]]);
    expect(selection).not.toHaveBeenCalled();
  });

  it.each(['light', 'medium'] as const)('notifies success and warning at %s', (strength) => {
    haptics.success(strength);
    haptics.warning(strength);

    expect(notification.mock.calls).toEqual([
      [Haptics.NotificationFeedbackType.Success],
      [Haptics.NotificationFeedbackType.Warning],
    ]);
    expect(impact).not.toHaveBeenCalled();
  });

  it.each(['select', 'move'] as const)('fires one heavy impact for %s at Strong', (haptic) => {
    haptics[haptic]('strong');
    jest.runAllTimers();

    expect(impact.mock.calls).toEqual([[Heavy]]);
    expect(selection).not.toHaveBeenCalled();
  });

  it('pulses twice at Strong, further apart for a warning than for a success', () => {
    const success = intervalOf('success');
    const warning = intervalOf('warning');

    expect(warning).toBeGreaterThan(success);
    expect(notification).not.toHaveBeenCalled();
  });

  it.each(['strong', 'off'] as const)(
    'drops the second pulse when a haptic at %s follows',
    (strength) => {
      haptics.warning('strong');
      haptics.move(strength);
      jest.runAllTimers();

      expect(impact).toHaveBeenCalledTimes(strength === 'off' ? 1 : 2);
    },
  );

  it.each([
    ['selection', () => selection, () => haptics.select('light')],
    ['impact', () => impact, () => haptics.move('light')],
  ] as const)('ignores a %s failure', async (_name, mock, fire) => {
    mock().mockRejectedValueOnce(new Error('no engine'));

    expect(fire).not.toThrow();
    await Promise.resolve();
  });

  it('ignores a failure of the second pulse', async () => {
    impact.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('no engine'));

    haptics.success('strong');

    expect(() => jest.runAllTimers()).not.toThrow();
    expect(impact).toHaveBeenCalledTimes(2);
    await Promise.resolve();
  });
});
