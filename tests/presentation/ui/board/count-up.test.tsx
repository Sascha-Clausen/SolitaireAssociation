import { act, renderHook } from '@testing-library/react-native';
import { useCountUp, type CountUp } from '@/presentation/hooks/use-count-up';
import { settleScale } from '@/presentation/layout/card-motion-pose';

afterEach(() => {
  jest.useRealTimers();
});

describe('useCountUp', () => {
  it('shows the old count until the landing, then steps up', async () => {
    jest.useFakeTimers();
    const countUp: CountUp = { key: 1, from: 0, delayMs: 200 };
    const { result } = await renderHook(() => useCountUp(2, countUp));
    expect(result.current).toBe(0);

    await act(async () => jest.advanceTimersByTime(199));
    expect(result.current).toBe(0);
    await act(async () => jest.advanceTimersByTime(1));
    expect(result.current).toBe(1);
    await act(async () => jest.advanceTimersByTime(60));
    expect(result.current).toBe(2);
  });

  it('shows the count at once without a count-up', async () => {
    const { result } = await renderHook(() => useCountUp(3, null));
    expect(result.current).toBe(3);
  });
});

describe('settleScale', () => {
  it('grows from 0.86 to 1 and never passes it', () => {
    expect(settleScale(0)).toBeCloseTo(0.86);
    expect(settleScale(1)).toBe(1);
    expect(settleScale(1.2)).toBe(1);
  });
});
