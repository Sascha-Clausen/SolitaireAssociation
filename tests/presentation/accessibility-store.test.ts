import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { useReducedMotion } from '@/presentation/hooks/use-reduced-motion';
import { useScreenReader } from '@/presentation/hooks/use-screen-reader';
import {
  createAccessibilityFlagStore,
  warmAccessibilityFlags,
} from '@/presentation/accessibility-store';

describe('accessibility store', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  it('asks the platform and listens once however many components read Reduce Motion', async () => {
    const ask = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const listen = jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockReturnValue({ remove: () => undefined });

    const hooks = [];
    for (let i = 0; i < 10; i += 1) {
      hooks.push(await renderHook(() => useReducedMotion()));
    }
    await act(async () => undefined);

    expect(ask).toHaveBeenCalledTimes(1);
    expect(listen).toHaveBeenCalledTimes(1);
    expect(hooks.every((hook) => hook.result.current === true)).toBe(true);
    for (const hook of hooks) {
      await hook.unmount();
    }
  });

  it('asks the platform and listens once however many components read the screen reader', async () => {
    const ask = jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    const listen = jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockReturnValue({ remove: () => undefined });

    const hooks = [];
    for (let i = 0; i < 10; i += 1) {
      hooks.push(await renderHook(() => useScreenReader()));
    }

    expect(ask).toHaveBeenCalledTimes(1);
    expect(listen).toHaveBeenCalledTimes(1);
    for (const hook of hooks) {
      await hook.unmount();
    }
  });

  it('removes the OS listener when the last reader goes away', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    const remove = jest.fn();
    jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue({ remove });

    const first = await renderHook(() => useReducedMotion());
    const second = await renderHook(() => useReducedMotion());
    await first.unmount();
    expect(remove).not.toHaveBeenCalled();
    await second.unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('warms both answers before any component reads them', async () => {
    const motion = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const reader = jest.spyOn(AccessibilityInfo, 'isScreenReaderEnabled').mockResolvedValue(true);
    jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue({ remove: () => undefined });

    const stop = warmAccessibilityFlags();
    await act(async () => undefined);
    const { result, unmount } = await renderHook(() => useReducedMotion());

    expect(result.current).toBe(true);
    await unmount();
    expect(motion).toHaveBeenCalledTimes(1);
    expect(reader).toHaveBeenCalledTimes(1);
    stop();
  });

  it('does not leak an OS listener when the same listener subscribes twice', () => {
    const query = jest.fn().mockResolvedValue(false);
    const remove = jest.fn();
    const listen = jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue({ remove });

    const store = createAccessibilityFlagStore(query, 'reduceMotionChanged');
    const listener = jest.fn();
    const unsubscribeFirst = store.subscribe(listener);
    const unsubscribeSecond = store.subscribe(listener);

    expect(query).toHaveBeenCalledTimes(1);
    expect(listen).toHaveBeenCalledTimes(1);

    unsubscribeFirst();
    expect(remove).not.toHaveBeenCalled();

    unsubscribeSecond();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('keeps the system listener and the other reader when one subscription of the same listener ends', () => {
    const remove = jest.fn();
    jest.spyOn(AccessibilityInfo, 'addEventListener').mockReturnValue({ remove });
    const store = createAccessibilityFlagStore(() => Promise.resolve(true), 'reduceMotionChanged');
    const listener = jest.fn();

    const first = store.subscribe(listener);
    const second = store.subscribe(listener);
    first();
    first();

    expect(remove).not.toHaveBeenCalled();
    second();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
