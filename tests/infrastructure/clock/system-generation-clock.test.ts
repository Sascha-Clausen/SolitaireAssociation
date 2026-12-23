import { systemGenerationClock } from '@/infrastructure/clock/system-generation-clock';

describe('systemGenerationClock', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('reads the monotonic clock, so a wall-clock change cannot stretch or cut the time limit', () => {
    jest.spyOn(performance, 'now').mockReturnValueOnce(1_000).mockReturnValueOnce(1_250);
    jest.spyOn(Date, 'now').mockReturnValue(0);

    expect(systemGenerationClock.now()).toBe(1_000);
    expect(systemGenerationClock.now()).toBe(1_250);
  });

  it('resolves only after work that was already queued has run', async () => {
    const order: string[] = [];
    setTimeout(() => order.push('queued'), 0);

    await systemGenerationClock.yield();
    order.push('after yield');

    expect(order).toEqual(['queued', 'after yield']);
  });
});
