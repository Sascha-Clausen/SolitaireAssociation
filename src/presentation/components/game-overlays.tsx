import type { AssociationCost } from '@/application/association-cost';
import type { GameViewModel } from '../selectors/game-view-model';
import { LevelCompletedOverlay } from './level-completed-overlay';
import { MenuModal } from './menu-modal';
import { OutOfMovesOverlay } from './out-of-moves-overlay';
import { RulesModal } from './rules-modal';

export type GameOverlaysProps = {
  readonly viewModel: GameViewModel;
  readonly hasNextLevel?: boolean;
  readonly menuVisible?: boolean;
  readonly rulesVisible?: boolean;
  /** The Wrong association option, for the rules text. */
  readonly associationCost?: AssociationCost;
  readonly onCloseMenu?: () => void;
  readonly onRestart?: () => void;
  /** New level from the game menu. Only given for a generated game. */
  readonly onMenuNewLevel?: () => void;
  readonly onShowRules?: () => void;
  readonly onExit?: () => void;
  readonly onCloseRules?: () => void;
  readonly onNextLevel?: () => void;
  readonly onReplay?: () => void;
  readonly onLevelSelect?: () => void;
  /** New level from the win overlay. Only given for a generated game. */
  readonly onNewLevel?: () => void;
  readonly newLevelPending?: boolean;
  readonly newLevelError?: string | null;
  /** Undo from the out-of-moves overlay; given only when undo is available there. */
  readonly onOutOfMovesUndo?: () => void;
  readonly onGrantMoves?: () => void;
};

/** The menu, rules and end-of-level overlays, mounted by `GameScreen` over either board. */
export function GameOverlays({
  viewModel,
  hasNextLevel = false,
  menuVisible = false,
  rulesVisible = false,
  associationCost = 'charge',
  onCloseMenu,
  onRestart,
  onMenuNewLevel,
  onShowRules,
  onExit,
  onCloseRules,
  onNextLevel,
  onReplay,
  onLevelSelect,
  onNewLevel,
  newLevelPending,
  newLevelError,
  onOutOfMovesUndo,
  onGrantMoves,
}: GameOverlaysProps) {
  return (
    <>
      <MenuModal
        visible={menuVisible}
        onClose={onCloseMenu ?? (() => undefined)}
        onRestart={onRestart}
        onNewLevel={onMenuNewLevel}
        onShowRules={onShowRules}
        onExit={onExit}
      />
      <RulesModal
        visible={rulesVisible}
        associationCost={associationCost}
        onClose={onCloseRules ?? (() => undefined)}
      />
      <LevelCompletedOverlay
        visible={viewModel.isLevelCompleted}
        levelName={viewModel.levelName}
        hasNextLevel={hasNextLevel}
        onNextLevel={onNextLevel}
        onReplay={onReplay}
        onLevelSelect={onLevelSelect}
        onNewLevel={onNewLevel}
        newLevelPending={newLevelPending}
        newLevelError={newLevelError}
      />
      <OutOfMovesOverlay
        visible={viewModel.isOutOfMoves}
        onUndo={onOutOfMovesUndo}
        onGrantMoves={onGrantMoves}
        onRestart={onRestart}
        onLevelSelect={onLevelSelect}
      />
    </>
  );
}
