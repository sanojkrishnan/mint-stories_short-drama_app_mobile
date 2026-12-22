import { createContext, useEffect, useState } from 'react';
import { ActivityIndicator, Animated, Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import * as SecureStore from 'expo-secure-store';
import { baseURL } from '../services/apiClient';
import { dismissedResume } from '../services/accountStorage';
import { resolveCoverUrl } from '../services/coverUrl';
import { resolveLibraryStory, type HomeData, type Story } from '../services/home';
import { latestCheckpoint, onHistorySaved, type HistoryCheckpoint } from '../services/progress';
import { useVip } from '../services/VipMembership';
import { usePalette } from '../theme/ThemeProvider';
import { colors } from '../theme/colors';
import { cardHeight, cardWidth, useResumeDrag } from './useResumeDrag';

// Reuse the latest Home artwork without keeping a second catalogue request.
export const ResumeCatalogue = createContext<(data: HomeData) => void>(() => undefined);

type Props = { hidden: boolean; footerTop: number; cancel: () => void; catalogue?: HomeData; open: (story: Story) => void; busy: boolean };

// Identify a single saved position, including a later replay of the same episode.
function checkpointKey(entry: HistoryCheckpoint) {
  return entry._id + '.' + entry.updatedAt;
}

// Start once per viewer and never let a delayed startup read replace new playback.
function useLatestEpisode(viewerId?: string) {
  const [entry, setEntry] = useState<HistoryCheckpoint>();
  useEffect(() => {
    setEntry(undefined);
    if (!viewerId) return;
    const controller = new AbortController();
    const unsubscribe = onHistorySaved(saved => {
      if (saved.userId !== viewerId) return;
      controller.abort();
      setEntry(saved);
    });
    Promise.all([
      latestCheckpoint(controller.signal),
      SecureStore.getItemAsync(dismissedResume).catch(() => null),
    ]).then(([saved, dismissed]) => {
      if (!controller.signal.aborted && saved?.userId === viewerId && checkpointKey(saved) !== dismissed) {
        setEntry(saved);
      }
    }).catch(() => {
      // An unavailable history service must not block catalogue browsing.
    });
    return () => { controller.abort(); unsubscribe(); };
  }, [viewerId]);

  // Dismiss locally without changing the episode's saved time.
  function dismiss() {
    if (!entry) return;
    setEntry(undefined);
    void SecureStore.setItemAsync(dismissedResume, checkpointKey(entry)).catch(() => {
      // Keep the card hidden for this session when device storage is unavailable.
    });
  }

  return { entry: entry?.userId === viewerId ? entry : undefined, dismiss };
}

// Reuse loaded artwork and fetch only a missing series, never the entire history.
export function ResumeCard({ catalogue, open, busy, hidden, cancel, footerTop }: Props) {
  const { profile } = useVip();
  const { dark } = usePalette();
  const { entry, dismiss } = useLatestEpisode(profile?.id);
  const [extra, setExtra] = useState<Story>();
  const dramaId = entry?.dramaId;
  const known = catalogue?.banners.find(item => item._id === dramaId)
    ?? catalogue?.channels.flatMap(channel => channel.dramas).find(item => item._id === dramaId);
  const story = known ?? (extra?._id === dramaId ? extra : undefined);

  // Stop the artwork lookup if the viewer switches accounts or resumes another series.
  useEffect(() => {
    if (!dramaId || story || hidden) return;
    const controller = new AbortController();
    resolveLibraryStory({ dramaId }, controller.signal).then(result => {
      if (result && !controller.signal.aborted) setExtra(result);
    }).catch(() => { /* Leave unavailable titles in Library. */ });
    return () => controller.abort();
  }, [dramaId, story, hidden]);

  const drag = useResumeDrag(!hidden && !!story && !!entry?.lastEpisodeNumber, busy, footerTop);
  if (hidden || !story || !entry?.lastEpisodeNumber) return null;
  const uri = resolveCoverUrl(story.coverUrl, baseURL) ?? resolveCoverUrl(story.featuredCoverUrl, baseURL);
  const seconds = Math.floor(entry.positionSeconds || 0);
  const timestamp = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  return <>
  <Animated.View {...drag.handlers} style={[styles.card, { transform: drag.transform }]}
    pointerEvents={drag.tucked ? 'none' : 'auto'} accessibilityElementsHidden={drag.tucked}
    importantForAccessibility={drag.tucked ? 'no-hide-descendants' : 'auto'}
    onTouchStart={drag.pause} onTouchEnd={drag.arm} onTouchCancel={drag.arm}>
    <Pressable accessibilityRole="button" disabled={busy} onPress={() => open(story)}
      accessibilityLabel={'Resume ' + story.title + ', episode ' + entry.lastEpisodeNumber + ' at ' + timestamp}
      accessibilityHint="Drag to move the thumbnail"
      style={({ pressed }) => [styles.artwork, pressed && { opacity: 0.85 }]}>
      {uri && <Image source={{ uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />}
      <View pointerEvents="none" style={styles.play}>
        {busy ? <ActivityIndicator size="small" color={colors.background} /> :
          <Svg width={18} height={18} viewBox="0 0 18 18">
            <Path d="M5 2L16 9L5 16Z" fill={colors.background} />
          </Svg>}
      </View>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss resume card" onPress={() => { cancel(); dismiss(); }}
      style={styles.close} hitSlop={6}>
      <Svg width={16} height={16} viewBox="0 0 16 16">
        <Path d="M4 4L12 12M12 4L4 12" stroke={colors.background} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    </Pressable>
  </Animated.View>
  {drag.tucked && <Pressable accessibilityRole="button" accessibilityLabel="Show resume thumbnail"
    hitSlop={8} onPress={drag.reveal} style={[styles.handle, drag.handle,
      dark && { backgroundColor: colors.background + 'E6' },
      drag.onRight ? styles.rightEdge : styles.leftEdge]}>
    <Svg width={18} height={18} viewBox="0 0 18 18">
      <Path d={drag.onRight ? 'M11 4L6 9L11 14' : 'M7 4L12 9L7 14'}
        stroke={dark ? colors.ink : colors.background} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  </Pressable>}
  </>;
}

const styles = StyleSheet.create({
  handle: { position: 'absolute', width: 28, height: 54, zIndex: 11, elevation: 6,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.ink + 'E6' },
  rightEdge: { borderTopLeftRadius: 15, borderBottomLeftRadius: 15 },
  leftEdge: { borderTopRightRadius: 15, borderBottomRightRadius: 15 },
  card: { position: 'absolute', left: 0, top: 0, zIndex: 10, width: cardWidth, height: cardHeight },
  artwork: { position: 'absolute', left: 0, bottom: 0, width: cardWidth - 10, height: cardHeight - 10,
    borderRadius: 13, overflow: 'hidden', backgroundColor: colors.ink, elevation: 5,
    borderWidth: 1, borderColor: colors.background + '88', alignItems: 'center', justifyContent: 'center' },
  play: { backgroundColor: colors.playerBlack + '88', width: 32, height: 32, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.background + '99' },
  close: { position: 'absolute', right: 0, top: 0, width: 26, height: 26, borderRadius: 13, elevation: 6,
    backgroundColor: colors.ink, borderWidth: 1, borderColor: colors.background + 'AA',
    alignItems: 'center', justifyContent: 'center' },
});
