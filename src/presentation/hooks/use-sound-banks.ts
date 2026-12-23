import { useEffect } from 'react';
import { soundBanksOf } from '../sound/sound-banks';
import { soundPlayer } from '../sound/sound-player';
import { useAppOptions } from './use-app-options';

/** Keeps the sound player on the choices of the sound menu. Mounted once, in the root layout. */
export function useSoundBanks(): void {
  const current = useAppOptions();
  useEffect(() => soundPlayer.setBanks(soundBanksOf(current)), [current]);
}
