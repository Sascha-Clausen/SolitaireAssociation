import { act, renderHook } from '@testing-library/react-native';
import { DEFAULT_APP_OPTIONS } from '@/presentation/options/app-options';
import {
  encodeSaveEnvelope,
  OPTIONS_VERSION,
  STORAGE_KEYS,
} from '@/infrastructure/repositories/save-envelope';
import { useAppOptions } from '@/presentation/hooks/use-app-options';
import { useOptions } from '@/presentation/hooks/use-options';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';

/** An entry as builds before the split wrote it: one flat object, no default among the values. */
const SAVED = {
  quickPlayTimeLimitMs: 1500,
  customTimeLimitMs: 12000,
  seedsPerRequest: 100,
  candidateLimit: 3,
  branchLimit: 25,
  unsolvedRank: 'first',
  associationCost: 'free',
  undoMode: 'refund',
  undoDepth: 5,
  dragMinDistance: 0,
  dragSnapBackMs: 600,
  dragGhostScale: 1.3,
  dragThrowSpeed: 1500,
  dragThrowAngle: 45,
  dragNearMiss: 1.5,
  dragThrowFlightMs: 300,
  dragTiltDegrees: 5,
  dragRunSpacing: 0.5,
  joinAnimation: 'glow',
  completeAnimation: 'glow',
  hapticStrength: 'strong',
  tapSound: 'classic',
  drawSound: 'marimba',
  placeSound: 'marimba',
  undoSound: 'marimba',
  thudSound: 'marimba',
  recycleSound: 'marimba',
  sendBackSound: 'marimba',
  restartSound: 'marimba',
  dealSound: 'marimba',
  errorSound: 'marimba',
  unlockSound: 'marimba',
  grantSound: 'marimba',
  categorySound: 'marimba',
  winSound: 'classic',
  loseSound: 'marimba',
};

const { unsolvedRank: _renamed, ...KEPT } = SAVED;

/**
 * What it reads as: options that came later take their defaults. The unsolved rank was renamed on
 * purpose, so an earlier value gives way to each difficulty's own rank (ADR-0052).
 */
const READ = {
  ...KEPT,
  cardSplitScale: 0.8,
  dragThrowSpin: 15,
  dragLandingBounce: 0.08,
  unsolvedRanking: 'preset',
  foundationSound: 'hop',
};

async function renderSaved(data: object) {
  const services = makeServices([]);
  await services.storage.setItem(STORAGE_KEYS.options, encodeSaveEnvelope(OPTIONS_VERSION, data));
  const { result } = await renderHook(() => ({ options: useAppOptions(), screen: useOptions() }), {
    wrapper: makeWrapper(services),
  });
  await act(() => services.options.load());
  const readEntry = async () =>
    JSON.parse((await services.storage.getItem(STORAGE_KEYS.options)) ?? 'null');
  return { result, readEntry };
}

describe('advanced settings saved by an earlier build', () => {
  it('still apply, except the renamed unsolved rank', async () => {
    const { result } = await renderSaved(SAVED);

    expect(result.current.options).toEqual(READ);
  });

  it('are written back flat, with only the stepped value changed', async () => {
    const { result, readEntry } = await renderSaved(SAVED);

    await act(async () => result.current.screen.step('dragTiltDegrees', 1));

    expect(await readEntry()).toEqual({ version: 1, data: { ...READ, dragTiltDegrees: 6 } });
  });

  it('take the default for an invalid visual value and keep the others', async () => {
    const { result } = await renderSaved({ ...SAVED, dragTiltDegrees: 99, winSound: 'kalimba' });

    expect(result.current.options).toEqual({ ...READ, dragTiltDegrees: 10, winSound: 'mix' });
  });

  it('lose a removed setting at the next change', async () => {
    const { result, readEntry } = await renderSaved({ ...SAVED, boardStyle: '3d' });

    expect(result.current.options).toEqual(READ);
    await act(async () => result.current.screen.reset());

    expect(await readEntry()).toEqual({ version: 1, data: DEFAULT_APP_OPTIONS });
  });
});
