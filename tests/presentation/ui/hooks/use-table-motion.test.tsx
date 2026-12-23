import { act, renderHook } from '@testing-library/react-native';
import { useTableMotion } from '@/presentation/hooks/use-table-motion';
import { DEAL_CAP_MS, FADE_MS } from '@/presentation/layout/deal-timing';
import { TABLE_AT_REST, type TableMotionState } from '@/presentation/models/table-motion';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

jest.mock('@/presentation/sound/sound-player', () => ({
  soundPlayer: { play: jest.fn(), preload: jest.fn() },
  configureAudio: jest.fn(),
}));

const play = soundPlayer.play as jest.Mock;
const COVERED: TableMotionState = {
  phase: 'covered',
  kind: 'new',
  holding: false,
  fromCentre: false,
};

async function renderMotion({
  animated = true,
  initial = TABLE_AT_REST,
  ready = true,
}: { animated?: boolean; initial?: TableMotionState; ready?: boolean } = {}) {
  const Wrapper = makeWrapper(makeServices([]));
  return renderHook(
    (props: { ready: boolean }) => useTableMotion({ animated, initial, ready: props.ready }),
    { wrapper: Wrapper, initialProps: { ready } },
  );
}

const pass = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

beforeEach(() => {
  play.mockClear();
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('useTableMotion', () => {
  it('runs onFaded once the old cards have faded', async () => {
    const onFaded = jest.fn();
    const { result } = await renderMotion();

    await act(async () => result.current.fade('restart', onFaded));
    expect(result.current.phase).toBe('fading');
    await pass(FADE_MS - 1);
    expect(onFaded).not.toHaveBeenCalled();
    await pass(1);

    expect(onFaded).toHaveBeenCalledTimes(1);
    expect(result.current.phase).toBe('covered');
    expect(result.current.holding).toBe(true);
  });

  it('ignores a second fade', async () => {
    const first = jest.fn();
    const second = jest.fn();
    const { result } = await renderMotion();

    await act(async () => {
      result.current.fade('restart', first);
      result.current.fade('restart', second);
    });
    await pass(FADE_MS);

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).not.toHaveBeenCalled();
  });

  it('never runs onFaded after a reset or an unmount', async () => {
    const onFaded = jest.fn();
    const reset = await renderMotion();
    await act(async () => reset.result.current.fade('restart', onFaded));
    await act(async () => reset.result.current.reset());
    const unmounted = await renderMotion();
    await act(async () => unmounted.result.current.fade('restart', onFaded));
    await unmounted.unmount();
    await pass(FADE_MS * 2);

    expect(onFaded).not.toHaveBeenCalled();
    expect(reset.result.current.phase).toBe('rest');
  });

  it('plays deal once for a new level and never for a restart', async () => {
    const fresh = await renderMotion({ initial: COVERED });
    expect(fresh.result.current.phase).toBe('dealing');
    expect(play.mock.calls).toEqual([['deal']]);
    play.mockClear();

    const { result } = await renderMotion();
    await act(async () => result.current.fade('restart', () => undefined));
    await pass(FADE_MS);
    await act(async () => result.current.release());

    expect(result.current.phase).toBe('dealing');
    expect(play).not.toHaveBeenCalled();
  });

  it('ends a deal at the time cap', async () => {
    const { result } = await renderMotion({ initial: COVERED });

    await pass(DEAL_CAP_MS - 1);
    expect(result.current.phase).toBe('dealing');
    await pass(1);

    expect(result.current.phase).toBe('rest');
  });

  it('starts the deal when the screen becomes ready', async () => {
    const { result, rerender } = await renderMotion({ initial: COVERED, ready: false });
    expect(result.current.phase).toBe('covered');
    expect(play).not.toHaveBeenCalled();

    await rerender({ ready: true });

    expect(result.current.phase).toBe('dealing');
  });

  it('shuffles until released, then deals from the centre', async () => {
    const { result } = await renderMotion();
    await act(async () => result.current.fade('new', () => result.current.shuffle()));
    await pass(FADE_MS);
    expect(result.current.phase).toBe('shuffling');
    expect(play).not.toHaveBeenCalled();

    await act(async () => result.current.release());

    expect(result.current.phase).toBe('dealing');
    expect(result.current.fromCentre).toBe(true);
    expect(play.mock.calls).toEqual([['deal']]);
  });

  it('keeps the sound and skips the motion without animation', async () => {
    const onFaded = jest.fn();
    const { result } = await renderMotion({ animated: false });

    await act(async () => result.current.fade('new', onFaded));
    expect(onFaded).toHaveBeenCalledTimes(1);
    expect(result.current.phase).toBe('covered');
    await act(async () => result.current.release());

    expect(result.current.phase).toBe('rest');
    expect(play.mock.calls).toEqual([['deal']]);
  });
});
