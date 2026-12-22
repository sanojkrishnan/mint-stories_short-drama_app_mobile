import { useLayoutEffect, useRef, useState } from 'react';
import type { FlatList, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

// Align the saved page after navigation and the playback bar resize the viewport.
export function usePagerLayout<Item>(index: number, commenting: boolean) {
  const list = useRef<FlatList<Item>>(null);
  const [height, setHeight] = useState(0);
  const anchored = useRef(false);
  const frame = useRef<number | undefined>(undefined);

  // Stop queued corrections before a swipe or another layout takes ownership.
  function cancelAlignment() {
    anchored.current = false;
    if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    frame.current = undefined;
  }

  // Never scroll against the previous page height during the layout callback.
  function measure(event: LayoutChangeEvent) {
    const size = event.nativeEvent.layout.height;
    if (!commenting && size > 0 && size !== height) setHeight(size);
  }

  // Retry after native content layout if the first offset was clamped to the old list size.
  function align() {
    if (!anchored.current || index < 0) return;
    list.current?.scrollToOffset({ offset: height * index, animated: false });
  }

  // Coalesce layout and scroll notifications until the native list has updated.
  function scheduleAlignment() {
    if (!anchored.current || frame.current !== undefined) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = undefined;
      align();
    });
  }

  // A finale gains a next-series footer after the decoder renders its first frame.
  function contentReady(_: number, contentHeight: number) {
    if (!anchored.current || contentHeight + 1 < height * (index + 1)) return;
    scheduleAlignment();
  }

  // Repair a clamped native offset only until the viewer or autoplay takes over.
  function checkOffset(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (Math.abs(event.nativeEvent.contentOffset.y - height * index) > 1) scheduleAlignment();
  }

  // Capture the current index only on resize, never on normal episode changes.
  useLayoutEffect(() => {
    if (!height) return;
    anchored.current = true;
    scheduleAlignment();
    return cancelAlignment;
  }, [height]);

  return { list, height, measure, contentReady, checkOffset, cancelAlignment };
}
