import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { useReducedMotionAnswer } from '@/presentation/hooks/use-reduced-motion';
import { useScreenReaderAnswer } from '@/presentation/hooks/use-screen-reader';

type Listener = (value: boolean) => void;

/** The first platform answer stays pending until the test resolves it; change events go to `emit`. */
function platform(ask: 'isReduceMotionEnabled' | 'isScreenReaderEnabled') {
  let answer: (value: boolean) => void = () => undefined;
  let listener: Listener = () => undefined;
  jest
    .spyOn(AccessibilityInfo, ask)
    .mockReturnValue(new Promise<boolean>((resolve) => (answer = resolve)));
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation(((
    _event: string,
    handler: Listener,
  ) => {
    listener = handler;
    return { remove: () => undefined };
  }) as unknown as typeof AccessibilityInfo.addEventListener);
  return { answer: (value: boolean) => answer(value), emit: (value: boolean) => listener(value) };
}

describe('accessibility answers', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    ['Reduce Motion', 'isReduceMotionEnabled' as const, useReducedMotionAnswer],
    ['screen reader', 'isScreenReaderEnabled' as const, useScreenReaderAnswer],
  ])('keeps a %s change that arrives before the first answer', async (_name, ask, useAnswer) => {
    const phone = platform(ask);
    const { result } = await renderHook(() => useAnswer());
    expect(result.current).toBeNull();

    await act(async () => phone.emit(true));
    await act(async () => phone.answer(false));

    expect(result.current).toBe(true);
  });

  it.each([
    ['Reduce Motion', 'isReduceMotionEnabled' as const, useReducedMotionAnswer],
    ['screen reader', 'isScreenReaderEnabled' as const, useScreenReaderAnswer],
  ])('takes the first %s answer, then later changes', async (_name, ask, useAnswer) => {
    const phone = platform(ask);
    const { result } = await renderHook(() => useAnswer());

    await act(async () => phone.answer(false));
    expect(result.current).toBe(false);

    await act(async () => phone.emit(true));
    expect(result.current).toBe(true);
  });
});
