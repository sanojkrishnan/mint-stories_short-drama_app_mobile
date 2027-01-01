import { useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { usePlayerControls } from './PlayerControls';
import { usePageSettlement } from './usePageSettlement';
import { usePagerLayout } from './usePagerLayout';
import { settledPage, targetIndex, type PageTarget } from './pageTarget';
import type { SeriesTarget } from './useNextSeries';

type Paging = {
  numbers: number[];
  current: number;
  count: number;
  following?: SeriesTarget;
  select: (episode: number) => void;
  interrupt: () => void;
};

// Keep one owner of the native offset, including the page after the last episode.
export function useEpisodePaging({ numbers, current, count, following, select, interrupt }: Paging) {
  const { timer, scrubbing, drawerActive } = usePlayerControls();
  const target = useRef<PageTarget>(null);
  const dragOrigin = useRef<number | null>(null);
  const [sliding, setSliding] = useState(false);
  const [automaticTarget, setAutomaticTarget] = useState<number>();
  const currentIndex = numbers.indexOf(current);
  const { list, height, measure, contentReady, checkOffset, cancelAlignment } = usePagerLayout<number>(currentIndex);

  // Compute offsets for distant jumps without rendering intermediate players.
  function layout(_: unknown, index: number) {
    return { length: height, offset: height * index, index };
  }

  // Scroll through the same measured page as a manual swipe, keeping the current screen mounted.
  function advanceToSeries() {
    if (dragOrigin.current !== null || !list.current) return;
    cancelAlignment();
    target.current = 'series';
    setSliding(true);
    list.current.scrollToOffset({ offset: numbers.length * height, animated: true });
  }

  // Commit the new series once, only when its preview has filled the viewport.
  function finishSwipe(index: number) {
    if (scrubbing || drawerActive) return;
    const selected = settledPage(index, numbers, target.current, dragOrigin.current, current, count, !!following);
    if (selected === null) return;
    target.current = null;
    if (selected === 'series') {
      dragOrigin.current = null;
      setSliding(true);
      following?.start();
      return;
    }
    setSliding(false);
    if (dragOrigin.current !== null) {
      setAutomaticTarget(selected === dragOrigin.current + 1 ? selected : undefined);
      dragOrigin.current = null;
    }
    select(selected);
  }

  const settle = usePageSettlement(height, finishSwipe);

  // Some native programmatic scrolls finish without a momentum event.
  function observeSlide(event: NativeSyntheticEvent<NativeScrollEvent>) {
    checkOffset(event);
    settle.observe(event);
    const index = targetIndex(target.current, numbers);
    if (index >= 0 && Math.abs(event.nativeEvent.contentOffset.y - index * height) <= 1) finishSwipe(index);
  }

  // Let a manual drag override automatic advancement.
  function beginDrag() {
    interrupt();
    cancelAlignment();
    settle.begin();
    dragOrigin.current = current;
    setAutomaticTarget(undefined);
    timer.reveal();
    target.current = null;
    setSliding(false);
  }

  // A picker jump animates its own artwork. Autoplay uses the native list for adjacent pages.
  function move(number: number, index: number, automatic: boolean) {
    if (automatic && dragOrigin.current !== null) return;
    cancelAlignment();
    dragOrigin.current = null;
    setAutomaticTarget(automatic && number === current + 1 ? number : undefined);
    const adjacent = automatic && Math.abs(index - currentIndex) === 1;
    setSliding(adjacent);
    target.current = adjacent ? number : null;
    if (!adjacent) select(number);
    list.current?.scrollToIndex({ index, animated: adjacent });
  }

  return { list, height, measure, contentReady, layout, settle, observeSlide, beginDrag,
    advanceToSeries, move, sliding, automaticTarget };
}
