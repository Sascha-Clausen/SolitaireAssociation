import { devToolsEnabled } from '@/infrastructure/services/dev-tools';

const globals = globalThis as unknown as { __DEV__: boolean };

describe('devToolsEnabled', () => {
  const originalDev = globals.__DEV__;
  const originalSwitch = process.env.EXPO_PUBLIC_DEV_TOOLS;

  afterEach(() => {
    globals.__DEV__ = originalDev;
    if (originalSwitch === undefined) {
      delete process.env.EXPO_PUBLIC_DEV_TOOLS;
    } else {
      process.env.EXPO_PUBLIC_DEV_TOOLS = originalSwitch;
    }
  });

  function setBuild(dev: boolean, switchValue?: string) {
    globals.__DEV__ = dev;
    if (switchValue === undefined) {
      delete process.env.EXPO_PUBLIC_DEV_TOOLS;
    } else {
      process.env.EXPO_PUBLIC_DEV_TOOLS = switchValue;
    }
  }

  it('is on in a development build', () => {
    setBuild(true);

    expect(devToolsEnabled()).toBe(true);
  });

  it('is on in a release build when the preview switch is 1', () => {
    setBuild(false, '1');

    expect(devToolsEnabled()).toBe(true);
  });

  it('is off in a release build without the switch', () => {
    setBuild(false);

    expect(devToolsEnabled()).toBe(false);
  });

  it.each(['0', 'true', ''])('is off in a release build when the switch is %p', (value) => {
    setBuild(false, value);

    expect(devToolsEnabled()).toBe(false);
  });
});
