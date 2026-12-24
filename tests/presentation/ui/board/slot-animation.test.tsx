import { act, renderHook } from '@testing-library/react-native';
import { usePulse } from '@/presentation/components/foundation-motion/slot-animation';

type Props = { readonly pulseKey: number | null };

beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

async function renderPulse() {
  const onDone = jest.fn();
  const hook = await renderHook(
    ({ pulseKey }: Props) => usePulse(pulseKey, 300, { delayMs: 200, onDone }),
    { initialProps: { pulseKey: null } as Props },
  );
  await hook.rerender({ pulseKey: 1 });
  return { ...hook, onDone };
}

const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

describe('usePulse with a delay (docs/game-rules.md §8.2)', () => {
  it('never starts when the pulse is taken back before the landing', async () => {
    const { rerender, onDone } = await renderPulse();
    await wait(100);

    await rerender({ pulseKey: null });
    await wait(1000);

    expect(onDone).not.toHaveBeenCalled();
  });

  it('plays to its end when the pulse is taken back after it has started', async () => {
    const { rerender, onDone } = await renderPulse();
    await wait(250);

    await rerender({ pulseKey: null });
    await wait(1000);

    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
