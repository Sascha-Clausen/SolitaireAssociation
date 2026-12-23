import { createNewGameHolder } from '@/application/new-game-holder';
import { freshSave } from '@tests/support/fixtures/generation';

describe('new game holder', () => {
  it('hands the held game out once', () => {
    const holder = createNewGameHolder();
    const game = freshSave(7, 'easy');
    holder.hold(game);

    expect(holder.take(game.level.id)).toBe(game);
    expect(holder.take(game.level.id)).toBeNull();
  });

  it('keeps the held game when another level is asked for', () => {
    const holder = createNewGameHolder();
    const game = freshSave(7, 'easy');
    holder.hold(game);

    expect(holder.take('gen-easy-8')).toBeNull();
    expect(holder.take(game.level.id)).toBe(game);
  });

  it('replaces the held game with a newer one', () => {
    const holder = createNewGameHolder();
    const first = freshSave(7, 'easy');
    const second = freshSave(8, 'easy');
    holder.hold(first);

    holder.hold(second);

    expect(holder.take(first.level.id)).toBeNull();
    expect(holder.take(second.level.id)).toBe(second);
  });
});
