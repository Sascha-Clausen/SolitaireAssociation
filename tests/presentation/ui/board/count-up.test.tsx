import { act, renderHook } from '@testing-library/react-native';
import { useCountUp, type CountUp } from '@/presentation/hooks/use-count-up';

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
