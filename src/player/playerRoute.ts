import type { PlayerProps } from '../navigation/HomeStack';

type PlayerParams = PlayerProps['route']['params'];
type Navigation = Pick<PlayerProps['navigation'], 'isFocused' | 'setParams'>;

// Keep the original native presentation across all series played inside this route.
export function opensPlayer(params?: PlayerParams) {
  return !!params && params.pickerSlide === undefined;
}

// Scroll and momentum callbacks can both finish the same handoff. Keep the active route and back stack.
export function seriesHandoff(navigation: Navigation, next: PlayerParams, signal: AbortSignal, hideControls: () => void) {
  let started = false;
  // Ignore an old page's completion after replay, swipe away or closing the player.
  return function start() {
    if (started || signal.aborted || !navigation.isFocused()) return;
    started = true;
    hideControls();
    navigation.setParams(next);
  };
}
