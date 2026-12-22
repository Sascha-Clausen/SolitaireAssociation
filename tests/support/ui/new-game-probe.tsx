import { useNewGame, type NewGameHandoff } from '@/presentation/new-game/new-game-context';

/** The handoff the rendered screen sees, so a test can read the request and report a failure. */
export const newGame: { current: NewGameHandoff | null } = { current: null };

export function NewGameProbe() {
  // eslint-disable-next-line react-compiler/react-compiler
  newGame.current = useNewGame();
  return null;
}
