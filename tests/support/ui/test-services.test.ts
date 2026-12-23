import { freshSave, savedGame } from '@tests/support/fixtures/generation';
import { createValidLevel } from '@tests/support/fixtures/levels';
import { makeServices } from '@tests/support/ui/test-services';

describe('makeServices', () => {
  it('seeds the first level as a save the real repository loads', async () => {
    const level = createValidLevel();
    const services = makeServices([level]);

    expect(await services.loadActiveSave()).toEqual(savedGame(level));
    expect(services.stored.game.writeCount).toBe(0);
  });

  it('refuses a level whose ID is not a generated one', () => {
    expect(() => makeServices([{ ...createValidLevel(), id: 'level-1' }])).toThrow(/metadata/);
  });

  it('refuses a save the app would discard', () => {
    const save = freshSave(7, 'easy');
    const broken = { ...save, state: { ...save.state, status: 'LEVEL_COMPLETED' as const } };

    expect(() => makeServices([], broken)).toThrow(/STATUS_INCONSISTENT/);
  });
});
