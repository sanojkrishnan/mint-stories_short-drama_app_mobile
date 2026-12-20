import type { ForYouProps } from '../navigation/HomeStack';
import { PlayerScreen } from '../player/PlayerScreen';

// Share playback controls, capture protection and tab behavior with series playback.
export function ForYouScreen(props: ForYouProps) {
  return <PlayerScreen {...props} />;
}
