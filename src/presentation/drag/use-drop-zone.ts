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

  // Primitive keys keep the registration stable when callers pass inline destination literals.
  const kind = destination.kind;
  const index = destination.kind === 'tableau' ? destination.columnIndex : destination.slotIndex;

  useEffect(() => {
    const stableDestination: Destination =
      kind === 'tableau'
        ? { kind: 'tableau', columnIndex: index }
        : { kind: 'foundation', slotIndex: index };
    return registerZone({ destination: stableDestination, ref, clipRef, extendToClipBottom });
  }, [registerZone, kind, index, clipRef, extendToClipBottom]);

  return ref;
}
