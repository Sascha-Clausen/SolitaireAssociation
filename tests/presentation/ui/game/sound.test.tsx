import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { GameSession } from '@/application/game-session';
import { DEFAULT_APP_OPTIONS } from '@/presentation/options/app-options';
import type { GameSave } from '@/application/ports/game-repository';
import type { LevelDefinition } from '@/domain/models/level-definition';
import { GAME_STATUS } from '@/domain/value-objects/game-status';
import { useGame } from '@/presentation/hooks/use-game';
import { soundPlayer } from '@/presentation/sound/sound-player';
import {
  cardId,
  categoryCardId,
  createFixture,
  createEngineFixture,
  createLevelFromSpec,
  wordCardId,
  type LevelSpec,
} from '@tests/support/fixtures/engine';
import { freshSave } from '@tests/support/fixtures/generation';
import { makeServices, makeWrapper } from '@tests/support/ui/test-services';
import { COLORS, STUCK_SPEC } from '@tests/support/fixtures/stuck';

jest.mock('@/presentation/sound/sound-player', () => ({
  soundPlayer: { play: jest.fn(), preload: jest.fn() },
  configureAudio: jest.fn(),
}));

const play = soundPlayer.play as jest.Mock;

beforeEach(() => {
  play.mockClear();
});

const FLOWERS = categoryCardId('flowers');
const TULIP = wordCardId('flowers', 'Tulip');
const PETS = categoryCardId('pets');
const DOG = wordCardId('pets', 'Dog');

const ONE_DRAW_SPEC: LevelSpec = {
  categories: [{ id: 'flowers', name: 'Flowers', words: ['Tulip', 'Rose'] }],
  tableau: [[FLOWERS], [TULIP]],
  drawPile: [wordCardId('flowers', 'Rose')],
};

/** One move only: the first draw runs the budget out. */
const ONE_MOVE_SPEC: LevelSpec = { ...ONE_DRAW_SPEC, moves: 1 };

/** Flowers and Pets, one word each: completing Flowers keeps the level going. */
const ASSOCIATION_SPEC: LevelSpec = {
  categories: [
    { id: 'flowers', name: 'Flowers', words: ['Tulip'] },
    { id: 'pets', name: 'Pets', words: ['Dog'] },
  ],
  tableau: [[TULIP, FLOWERS], [DOG]],
  drawPile: [PETS],
  foundationSlots: 2,
};

/** Flowers on the tableau, Pets activated on the tableau, Dog drawn last: the last completion wins. */
const WIN_SPEC: LevelSpec = {
  ...ASSOCIATION_SPEC,
  tableau: [[TULIP, FLOWERS], [PETS]],
  drawPile: [DOG],
};

async function renderGame(
  level: LevelDefinition,
  {
    free = false,
    saved = null,
    wrapSession,
  }: {
    readonly free?: boolean;
    readonly saved?: GameSave | null;
    readonly wrapSession?: (session: GameSession) => GameSession;
  } = {},
) {
  const services = makeServices([level], saved, wrapSession);
  if (free) {
    await services.options.set({ ...DEFAULT_APP_OPTIONS, associationCost: 'free' });
  }
  const hook = await renderHook(() => useGame(level.id), { wrapper: makeWrapper(services) });
  await waitFor(() => expect(hook.result.current.board.phase).toBe('ready'));
  return { ...hook, services };
}

/** Asserts that exactly one call was made, and that it played the cue. */
function expectOnly(cue: string) {
  expect(play.mock.calls).toEqual([[cue]]);
}

describe('useGame sound', () => {
  it('plays select on the first selection of a card', async () => {
    const { result } = await renderGame(createEngineFixture().level);

    await act(async () => result.current.commands.pressCard(cardId(FLOWERS)));

    expectOnly('select');
  });

  it('plays nothing on deselect', async () => {
    const { result } = await renderGame(createEngineFixture().level);

    await act(async () => result.current.commands.pressCard(cardId(FLOWERS)));
    play.mockClear();
    await act(async () => result.current.commands.pressCard(cardId(FLOWERS)));

    expect(result.current.board.selectedCardId).toBeNull();
    expect(play).not.toHaveBeenCalled();
  });

  it('plays select when a drag starts', async () => {
    const { result } = await renderGame(createFixture(ONE_DRAW_SPEC).level);

    let stack: readonly string[] | null = null;
    await act(async () => {
      stack = result.current.commands.beginDrag(cardId(FLOWERS));
    });

    expect(stack).not.toBeNull();
    expectOnly('select');
  });

  it('plays place for a category activation', async () => {
    const { result } = await renderGame(createEngineFixture().level);

    await act(async () => result.current.commands.pressCard(cardId(FLOWERS)));
    play.mockClear();
    await act(async () => result.current.commands.pressFoundationSlot(0));
    await waitFor(() =>
      expect(result.current.board.state?.foundation[0].categoryCardId).not.toBeNull(),
    );
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expectOnly('place');
  });

  it('plays place for a word assignment', async () => {
    const { result } = await renderGame(createEngineFixture().level);

    await act(async () => result.current.commands.pressCard(cardId(FLOWERS)));
    await act(async () => result.current.commands.pressFoundationSlot(0));
    await waitFor(() =>
      expect(result.current.board.state?.foundation[0].categoryCardId).not.toBeNull(),
    );
    await act(async () => result.current.commands.pressCard(cardId(TULIP)));
    play.mockClear();
    await act(async () => result.current.commands.pressFoundationSlot(0));
    await waitFor(() =>
      expect(result.current.board.state?.foundation[0].assignedWordIds).toHaveLength(1),
    );
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expectOnly('place');
  });

  it('plays draw for a draw', async () => {
    const { result } = await renderGame(createFixture(ONE_DRAW_SPEC).level);

    await act(async () => result.current.commands.draw());
    await waitFor(() => expect(result.current.board.state?.wastePile).toHaveLength(1));
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expectOnly('draw');
  });

  it('plays recycle for a recycle', async () => {
    const { result } = await renderGame(createFixture(ONE_DRAW_SPEC).level);

    await act(async () => result.current.commands.draw());
    await waitFor(() => expect(result.current.board.state?.wastePile).toHaveLength(1));
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));
    play.mockClear();
    await act(async () => result.current.commands.recycle());
    await waitFor(() => expect(result.current.board.state?.drawPile).toHaveLength(1));
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expectOnly('recycle');
  });

  it('plays thud for a rejected move', async () => {
    const { result } = await renderGame(createFixture(ONE_DRAW_SPEC).level);

    await act(async () => result.current.commands.draw());
    await waitFor(() => expect(result.current.board.state?.wastePile).toHaveLength(1));
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));
    play.mockClear();
    await act(async () => result.current.commands.draw());
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expectOnly('thud');
  });

  it('plays thud when a dragged card is dropped on no target', async () => {
    const { result } = await renderGame(createFixture(ONE_DRAW_SPEC).level);

    await act(async () => result.current.commands.beginDrag(cardId(FLOWERS)));
    play.mockClear();
    await act(async () => {
      await result.current.commands.dropCard(null);
    });

    expectOnly('thud');
  });

  it('plays thud when a dragged card is dropped on its own source column', async () => {
    const { result } = await renderGame(createFixture(ONE_DRAW_SPEC).level);

    await act(async () => result.current.commands.beginDrag(cardId(FLOWERS)));
    play.mockClear();
    await act(async () => {
      await result.current.commands.dropCard({ kind: 'tableau', columnIndex: 0 });
    });

    expectOnly('thud');
  });

  it('plays nothing when a drag is cancelled by the system', async () => {
    const { result } = await renderGame(createFixture(ONE_DRAW_SPEC).level);

    await act(async () => result.current.commands.beginDrag(cardId(FLOWERS)));
    play.mockClear();
    await act(async () => result.current.commands.cancelDrag());

    expect(play).not.toHaveBeenCalled();
  });

  it('plays error for a charged incorrect association', async () => {
    const { result } = await renderGame(createLevelFromSpec(ASSOCIATION_SPEC));

    await act(async () => result.current.commands.pressCard(cardId(FLOWERS)));
    await act(async () => result.current.commands.pressFoundationSlot(0));
    await waitFor(() =>
      expect(result.current.board.state?.foundation[0].categoryCardId).not.toBeNull(),
    );
    await act(async () => result.current.commands.pressCard(cardId(DOG)));
    play.mockClear();
    await act(async () => result.current.commands.pressFoundationSlot(0));
    await waitFor(() => expect(result.current.cues.feedback).not.toBeNull());
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expectOnly('error');
  });

  it('plays thud for a free incorrect association', async () => {
    const { result } = await renderGame(createLevelFromSpec(ASSOCIATION_SPEC), {
      free: true,
    });

    await act(async () => result.current.commands.pressCard(cardId(FLOWERS)));
    await act(async () => result.current.commands.pressFoundationSlot(0));
    await waitFor(() =>
      expect(result.current.board.state?.foundation[0].categoryCardId).not.toBeNull(),
    );
    await act(async () => result.current.commands.pressCard(cardId(DOG)));
    play.mockClear();
    await act(async () => result.current.commands.pressFoundationSlot(0));
    await waitFor(() => expect(result.current.cues.feedback).not.toBeNull());
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expectOnly('thud');
  });

  it('plays category only when a category completes and the level goes on', async () => {
    const { result } = await renderGame(createEngineFixture().level);

    await act(async () => result.current.commands.pressCard(cardId(FLOWERS)));
    await act(async () => result.current.commands.pressFoundationSlot(0));
    await waitFor(() =>
      expect(result.current.board.state?.foundation[0].categoryCardId).not.toBeNull(),
    );
    await act(async () => result.current.commands.pressCard(cardId(TULIP)));
    await act(async () => result.current.commands.pressFoundationSlot(0));
    await waitFor(() =>
      expect(result.current.board.state?.foundation[0].assignedWordIds).toHaveLength(1),
    );
    await act(async () => result.current.commands.draw());
    await waitFor(() => expect(result.current.board.state?.wastePile).toHaveLength(1));
    await act(async () => result.current.commands.pressCard(cardId(wordCardId('flowers', 'Rose'))));
    play.mockClear();
    await act(async () => result.current.commands.pressFoundationSlot(0));
    await waitFor(() => expect(result.current.board.state?.completedCategoryIds).toHaveLength(1));
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expectOnly('category');
  });

  it('plays win only when the last category completes', async () => {
    const { result } = await renderGame(createLevelFromSpec(WIN_SPEC));

    await act(async () => result.current.commands.pressCard(cardId(FLOWERS)));
    await act(async () => result.current.commands.pressFoundationSlot(0));
    await waitFor(() =>
      expect(result.current.board.state?.foundation[0].categoryCardId).not.toBeNull(),
    );
    await act(async () => result.current.commands.pressCard(cardId(TULIP)));
    await act(async () => result.current.commands.pressFoundationSlot(0));
    await waitFor(() => expect(result.current.board.state?.completedCategoryIds).toHaveLength(1));
    await act(async () => result.current.commands.pressCard(cardId(PETS)));
    await act(async () => result.current.commands.pressFoundationSlot(1));
    await waitFor(() =>
      expect(result.current.board.state?.foundation[1].categoryCardId).not.toBeNull(),
    );
    await act(async () => result.current.commands.draw());
    await waitFor(() => expect(result.current.board.state?.wastePile).toHaveLength(1));
    await act(async () => result.current.commands.pressCard(cardId(DOG)));
    play.mockClear();
    await act(async () => result.current.commands.pressFoundationSlot(1));
    await waitFor(() =>
      expect(result.current.board.state?.status).toBe(GAME_STATUS.LEVEL_COMPLETED),
    );
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expectOnly('win');
  });

  it('plays lose only when the status becomes out of moves', async () => {
    const { result } = await renderGame(createFixture(ONE_MOVE_SPEC).level);

    await act(async () => result.current.commands.draw());
    await waitFor(() => expect(result.current.board.state?.status).toBe(GAME_STATUS.OUT_OF_MOVES));
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expectOnly('lose');
  });

  it('plays nothing for a status rejection', async () => {
    const { result } = await renderGame(createFixture(ONE_MOVE_SPEC).level);

    await act(async () => result.current.commands.draw());
    await waitFor(() => expect(result.current.board.state?.status).toBe(GAME_STATUS.OUT_OF_MOVES));
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));
    play.mockClear();
    await act(async () => result.current.commands.draw());
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expect(play).not.toHaveBeenCalled();
  });

  it('plays undo for a successful undo', async () => {
    const { result } = await renderGame(createFixture(ONE_DRAW_SPEC).level);

    await act(async () => result.current.commands.draw());
    await waitFor(() => expect(result.current.board.state?.wastePile).toHaveLength(1));
    await waitFor(() => expect(result.current.board.canUndo).toBe(true));
    play.mockClear();
    await act(async () => result.current.commands.undo());
    await waitFor(() => expect(result.current.board.state?.wastePile).toHaveLength(0));
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expectOnly('undo');
  });

  it('plays restart for a restart', async () => {
    const { result } = await renderGame(createFixture(ONE_DRAW_SPEC).level);

    await act(async () => result.current.commands.draw());
    await waitFor(() => expect(result.current.board.state?.wastePile).toHaveLength(1));
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));
    play.mockClear();
    await act(async () => {
      await result.current.commands.restart();
    });
    await waitFor(() => expect(result.current.board.state?.wastePile).toHaveLength(0));
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expectOnly('restart');
  });

  it('plays grant for granted moves', async () => {
    const { result } = await renderGame(createFixture(ONE_MOVE_SPEC).level);

    await act(async () => result.current.commands.draw());
    await waitFor(() => expect(result.current.board.state?.status).toBe(GAME_STATUS.OUT_OF_MOVES));
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));
    play.mockClear();
    await act(async () => result.current.commands.grantMoves());
    await waitFor(() => expect(result.current.board.state?.status).toBe(GAME_STATUS.PLAYING));
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expectOnly('grant');
  });

  it('plays deal when a new level is ready', async () => {
    const saved = freshSave(7, 'medium');
    const { result } = await renderGame(saved.level, { saved });
    play.mockClear();

    let createdId: string | null = null;
    await act(async () => {
      createdId = await result.current.newLevel.create();
    });

    expect(createdId).not.toBeNull();
    expectOnly('deal');
  });

  it('plays nothing while Sound is off', async () => {
    const { result, services } = await renderGame(createFixture(ONE_DRAW_SPEC).level);
    await services.playerSettings.set({
      soundEnabled: false,
      dragHelpEnabled: true,
      language: 'en',
      wordBank: 'english',
      themeId: null,
    });

    await act(async () => result.current.commands.draw());
    await waitFor(() => expect(result.current.board.state?.wastePile).toHaveLength(1));
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expect(play).not.toHaveBeenCalled();
  });

  it('plays nothing for a cancelled drop while Sound is off', async () => {
    const { result, services } = await renderGame(createFixture(ONE_DRAW_SPEC).level);
    await services.playerSettings.set({
      soundEnabled: false,
      dragHelpEnabled: true,
      language: 'en',
      wordBank: 'english',
      themeId: null,
    });

    await act(async () => result.current.commands.beginDrag(cardId(FLOWERS)));
    await act(async () => {
      await result.current.commands.dropCard(null);
    });

    expect(play).not.toHaveBeenCalled();
  });
});

describe('useGame Send back sound', () => {
  it('plays its own sound for a Send back', async () => {
    const { result } = await renderGame(createLevelFromSpec(STUCK_SPEC));
    await act(async () => result.current.commands.pressCard(cardId(COLORS)));
    await act(async () => result.current.commands.pressFoundationSlot(0));
    await waitFor(() => expect(result.current.board.viewModel?.canSendBack).toBe(true));
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));
    await act(async () => result.current.commands.toggleSendBack());
    play.mockClear();

    await act(async () => result.current.commands.pressFoundationSlot(0));
    await waitFor(() => expect(result.current.board.state?.drawPile).toHaveLength(4));
    await waitFor(() => expect(result.current.newLevel.pending).toBe(false));

    expectOnly('sendBack');
  });
});
