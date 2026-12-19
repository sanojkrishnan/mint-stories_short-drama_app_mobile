import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { useRoute } from '@react-navigation/native';
import type { PlayerProps } from '../navigation/HomeStack';
import { shareSeries } from '../services/shareSeries';
import Svg, { Circle, Path } from 'react-native-svg';
import { setFavorite } from '../services/drama';
import { getSocialState, recordEpisodeShare, setEpisodeLike, type SocialState } from '../services/social';
import { colors } from '../theme/colors';
import { LikeHeart } from './LikeHeart';
import { CommentsSheet } from './CommentsSheet';

const paths = {
  like: 'M12 21L3 12C-2 5 6 -1 12 6C18 -1 26 5 21 12Z',
  comments: 'M5 18L3 22L10 20C25 22 26 3 12 3C3 3 -1 12 5 18Z',
  episodes: 'M2 7L12 2L22 7L12 12ZM2 12L12 17L22 12M2 17L12 22L22 17',
  share: 'M2 21Q3 8 13 8V3L23 12L13 21V16Q7 16 2 21Z',
  favorite: 'M5 3H19V22L12 17L5 22Z',
};
type Props = {
  banner: boolean;
  thumbnailUrl?: string;
  openEpisodes: () => void;
  episodeId: string;
  dramaId: string;
  number: number;
  commenting: boolean;
  setCommenting: (open: boolean) => void;
};

// Shorten large counts to keep the action column narrow.
function formatCount(count: number) {
  if (count < 1000) return String(count);
  const divisor = count >= 1000000 ? 1000000 : 1000;
  return Number((count / divisor).toFixed(1)) + (divisor === 1000 ? 'K' : 'M');
}

// Keep requests and controls scoped to the mounted episode.
export function EpisodeActions({ banner, thumbnailUrl, openEpisodes, episodeId, dramaId, number, commenting, setCommenting }: Props) {
  const { coverUrl, synopsis } = useRoute<PlayerProps['route']>().params;
  const [state, setState] = useState<SocialState>();
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  // Cancel stale reads when the viewer swipes away.
  useEffect(() => {
    const controller = new AbortController();
    // Keep playback independent of interaction failures.
    async function loadActions() {
      try {
        setState(await getSocialState(episodeId, controller.signal));
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    }
    void loadActions();
    // Release the outstanding read.
    return () => controller.abort();
  }, [episodeId, attempt]);

  // Retry only the social request.
  function retry() {
    setFailed(false);
    setAttempt(attempt + 1);
  }

  // Apply confirmed changes without losing concurrent count updates.
  function updateState(change: Partial<SocialState>) {
    // Merge with the latest server state.
    setState(previous => previous && { ...previous, ...change });
  }

  // Dispatch native sharing or persist the selected action.
  async function performAction(action: keyof typeof paths) {
    if (action === 'episodes') return openEpisodes();
    if (!state || busy) return;
    if (action === 'comments') return setCommenting(true);
    if (state.guest && action !== 'share') {
      return Alert.alert('Sign in required', 'Open Profile to sign in and like, comment or save.');
    }
    setBusy(true);
    try {
      if (action === 'like') updateState(await setEpisodeLike(episodeId, !state.liked));
      if (action === 'favorite') updateState({ favorite: await setFavorite(dramaId, !state.favorite) });
      if (action === 'share') {
        const shared = await shareSeries(state.title, number, synopsis, coverUrl, thumbnailUrl);
        if (shared) void recordEpisodeShare(episodeId);
      }
    } catch {
      Alert.alert('Could not complete this action', 'Please try again.');
    } finally {
      setBusy(false);
    }
  }

  // Give each icon a touch target and a screen reader label.
  function button(action: keyof typeof paths, label: string, caption: string | number, selected?: boolean) {
    // Bind this control to its own operation.
    function press() {
      void performAction(action);
    }
    const icon = action === 'like' ? (
      <LikeHeart selected={!!selected}>
        <Svg width={29} height={29} viewBox="0 0 24 24">
          <Path d={paths.like} stroke={colors.background} fill={selected ? colors.primary : colors.background} />
        </Svg>
      </LikeHeart>
    ) : null;
    return (
      <Pressable onPress={press} disabled={busy} accessibilityRole="button" accessibilityLabel={label}
        accessibilityState={{ selected, disabled: busy }} style={styles.button}>
        {icon ?? <Svg width={29} height={29} viewBox="0 0 24 24">
          <Path d={paths[action]} stroke={colors.background} fill={action === 'episodes' ? 'none' : selected ? colors.primary : colors.background}
            strokeWidth={action === 'episodes' ? 2 : 1} strokeLinejoin="round" />
          {action === 'comments' && <>
            <Circle cx={7} cy={11.5} r={1.3} fill={colors.ink} />
            <Circle cx={12} cy={11.5} r={1.3} fill={colors.ink} />
            <Circle cx={17} cy={11.5} r={1.3} fill={colors.ink} />
          </>}
        </Svg>}
        <Text style={styles.caption}>{typeof caption === 'number' ? formatCount(caption) : caption}</Text>
      </Pressable>
    );
  }

  // Resume according to the player's previous pause state.
  function closeComments() {
    setCommenting(false);
  }

  // Count only successful posts.
  function addedComment() {
    if (state) updateState({ commentCount: state.commentCount + 1 });
  }

  return (
    <View style={banner ? styles.row : styles.rail}>
      {!state && button('episodes', 'Choose episode', 'Episodes')}
      {state ? <>
        {button('favorite', state.favorite ? 'Remove drama from favorites' : 'Favorite drama',
          state.favorite ? 'Saved' : 'Save', state.favorite)}
        {button('comments', 'Comments, ' + state.commentCount, state.commentCount)}
        {button('like', (state.liked ? 'Unlike' : 'Like') + ', ' + state.likeCount, state.likeCount, state.liked)}
        {button('episodes', 'Choose episode', 'Episodes')}
        {button('share', 'Share episode', 'Share')}
        {commenting && <CommentsSheet guest={state.guest} episodeId={episodeId} close={closeComments} added={addedComment} />}
      </> : failed ? (
        <Pressable accessibilityRole="button" style={styles.button} onPress={retry}>
          <Text style={styles.caption}>Retry</Text>
        </Pressable>
      ) : <ActivityIndicator color={colors.background} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { position: 'absolute', bottom: 100, left: 8, right: 8, flexDirection: 'row', justifyContent: 'space-around' },
  rail: { position: 'absolute', right: 6, bottom: 40, alignItems: 'center',
    paddingVertical: 6, borderRadius: 28, minWidth: 56 },
  button: { minHeight: 58, minWidth: 56, justifyContent: 'center', alignItems: 'center', gap: 3 },
  caption: { textShadowColor: colors.ink, textShadowRadius: 5, color: colors.background, fontWeight: '700', fontSize: 12 },
});
