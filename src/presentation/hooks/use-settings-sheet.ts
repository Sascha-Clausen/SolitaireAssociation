import { useCallback } from 'react';
import { useServices } from '@/presentation/services-context';
import { soundPlayer } from '@/presentation/sound/sound-player';
import { resolveTheme, THEMES } from '../themes';
import { usePlayerSettings } from './use-player-settings';

export type ThemeChoice = {
  readonly id: string;
  readonly name: string;
  readonly selected: boolean;
};

export type UseSettingsSheetResult = {
  readonly soundEnabled: boolean;
  readonly setSoundEnabled: (enabled: boolean) => void;
  /** Every shipped theme, in picker order; the one in use is selected. */
  readonly themes: readonly ThemeChoice[];
  /** Applies a theme at once and saves it as a player setting. */
  readonly chooseTheme: (themeId: string) => void;
};

/** The player's Settings sheet (`docs/game-rules.md` §12.7): Sound and Theme. */
export function useSettingsSheet(): UseSettingsSheetResult {
  const { playerSettings } = useServices();
  const settings = usePlayerSettings();
  const current = resolveTheme(settings.themeId);

  const setSoundEnabled = useCallback(
    (enabled: boolean) => {
      if (enabled) {
        soundPlayer.play('tap');
      }
      void playerSettings.set({ ...playerSettings.get(), soundEnabled: enabled });
    },
    [playerSettings],
  );

  const chooseTheme = useCallback(
    (themeId: string) => {
      void playerSettings.set({ ...playerSettings.get(), themeId });
    },
    [playerSettings],
  );

  return {
    soundEnabled: settings.soundEnabled,
    setSoundEnabled,
    themes: THEMES.map((theme) => ({
      id: theme.id,
      name: theme.name,
      selected: theme.id === current.id,
    })),
    chooseTheme,
  };
}
