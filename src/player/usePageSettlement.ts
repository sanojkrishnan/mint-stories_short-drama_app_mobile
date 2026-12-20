import { useEffect, useRef } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

type Scroll = NativeSyntheticEvent<NativeScrollEvent>;

// Handle slow drags and programmatic snaps even when native momentum callbacks are absent.
export function usePageSettlement(height: number, select: (index: number) => void) {
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dragging = useRef(false);

  // Discard delayed selections on resize or unmount.
  useEffect(() => () => clearTimeout(timeout.current), [height]);

  // Keep the active decoder until the viewer releases the list.
  function begin() {
    clearTimeout(timeout.current);
    dragging.current = true;
  }

  // Only settle a page close to its final snapped position.
  function observe(event: Scroll) {
    if (dragging.current || !height) return;
    clearTimeout(timeout.current);
    const offset = event.nativeEvent.contentOffset.y;
    const index = Math.round(offset / height);
    if (Math.abs(offset - index * height) < 2) {
      timeout.current = setTimeout(() => select(index), 100);
    }
  }

  // Wait for a snap if the drag ended between two pages.
  function release(event: Scroll) {
    dragging.current = false;
    observe(event);
  }

  // Prefer the final native offset once momentum has stopped.
  function finish(event: Scroll) {
    clearTimeout(timeout.current);
    if (!dragging.current && height) select(Math.round(event.nativeEvent.contentOffset.y / height));
  }

  return { begin, observe, release, finish };
}
