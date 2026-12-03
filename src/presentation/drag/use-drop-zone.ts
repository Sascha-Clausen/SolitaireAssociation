import { useEffect, useRef } from 'react';
import type { Destination } from '@/presentation/models/destination';
import { useDrag, type ViewRef } from './drag-context';

type Options = {
  readonly clipRef?: ViewRef;
  readonly extendToClipBottom?: boolean;
};

export function useDropZone(destination: Destination, options?: Options): ViewRef {
  const { registerZone } = useDrag();
  const ref = useRef<ViewRef['current']>(null);
  const clipRef = options?.clipRef;
  const extendToClipBottom = options?.extendToClipBottom;

  useEffect(
    () => registerZone({ destination, ref, clipRef, extendToClipBottom }),
    [registerZone, destination, clipRef, extendToClipBottom],
  );

  return ref;
}
