import { useEffect, useState } from 'react';
import { useNavigation } from 'expo-router';
import { PAN_DURATION_MS } from '../navigation/screen-transition';

/** The one stack event the game screens listen to. */
export type StackEvents = {
  addListener(
    event: 'transitionEnd',
    listener: (event: { data?: { closing?: boolean } }) => void,
  ): () => void;
};

/** How long after the slide time the screen counts as entered when no event came. */
const ENTER_MARGIN_MS = 200;

/** True once the screen has finished sliding in; views measure where they are only then. */
export function useScreenEntered(): boolean {
  const navigation = useNavigation<StackEvents>();
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const unsubscribe = navigation.addListener('transitionEnd', (event) => {
      if (!event.data?.closing) {
        setEntered(true);
      }
    });
    const fallback = setTimeout(() => setEntered(true), PAN_DURATION_MS + ENTER_MARGIN_MS);
    return () => {
      unsubscribe();
      clearTimeout(fallback);
    };
  }, [navigation]);

  return entered;
}
