import { useEffect, useSyncExternalStore } from 'react';
import { useServices } from '../services-context';
import { soundBanksOf } from '../sound/sound-banks';
import { soundPlayer } from '../sound/sound-player';

/** Keeps the sound player on the choices of the sound menu. Mounted once, in the root layout. */
export function useSoundBanks(): void {
  const { options } = useServices();
  const read = () => options.get();
  const current = useSyncExternalStore(options.subscribe, read, read);
  useEffect(() => soundPlayer.setBanks(soundBanksOf(current)), [current]);
}
