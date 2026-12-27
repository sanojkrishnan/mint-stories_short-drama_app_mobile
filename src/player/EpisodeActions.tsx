import { showErrorAlert } from '../loading/useErrorAlert';
import { useErrorAlert } from '../loading/useErrorAlert';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { shareSeries } from '../services/shareSeries';
import { setFavorite } from '../services/drama';
import { startEpisodeSocial, recordEpisodeShare, setEpisodeLike, type SocialState } from '../services/social';
import { colors } from '../theme/colors';
import { ActionButtons, type EpisodeAction } from './ActionButtons';
import { CommentsSheet } from './CommentsSheet';

type Props = {
  started: boolean;
  banner: boolean;
  thumbnailUrl?: string;
  coverUrl?: string;
  synopsis?: string;
  episodeId: string;
  dramaId: string;
  number: number;
  commenting: boolean;
  setCommenting: (open: boolean) => void;
};

// Keep requests and controls scoped to the mounted episode.
export function EpisodeActions({ started, banner, coverUrl, synopsis, thumbnailUrl, episodeId, dramaId, number, commenting, setCommenting }: Props) {
  const [state, setState] = useState<SocialState>();
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  useErrorAlert(failed && 'Could not load episode actions.', retry);
  const [busy, setBusy] = useState<Partial<Record<EpisodeAction, boolean>>>({});

  // Ignore late UI updates while allowing the save to finish.
  useEffect(() => {
    if (!started) return;
    let active = true;
    // Keep playback independent of interaction failures.
    async function loadActions() {
      try {
        const initial = await startEpisodeSocial(episodeId);
        if (active) setState(initial);
      } catch {
        if (active) setFailed(true);
      }
    }
    void loadActions();
    return () => { active = false; };
  }, [episodeId, attempt, started]);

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
  async function performAction(action: EpisodeAction) {
    if (!state || busy[action]) return;
    if (action === 'comments') return setCommenting(true);
    setBusy(previous => ({ ...previous, [action]: true }));
    try {
      if (action === 'like') updateState(await setEpisodeLike(episodeId, !state.liked));
      if (action === 'favorite') {
        const favorite = await setFavorite(dramaId, !state.favorite);
        updateState({ favorite, saveCount: Math.max(0, state.saveCount + Number(favorite) - Number(state.favorite)) });
      }
      if (action === 'share') {
        const shared = await shareSeries(state.title, number, synopsis, coverUrl, thumbnailUrl);
        if (shared) {
          const shareCount = await recordEpisodeShare(episodeId).catch(() => {
            showErrorAlert('Share opened. The share count could not be updated.');
          });
          if (typeof shareCount === 'number') updateState({ shareCount });
        }
      }
    } catch {
      showErrorAlert('Could not complete this action. Please try again.');
    } finally {
      setBusy(previous => ({ ...previous, [action]: false }));
    }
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
      {failed ? (
        <Pressable accessibilityRole="button" style={styles.button} onPress={retry}>
          <Text style={styles.caption}>Retry</Text>
        </Pressable>
      ) : <ActionButtons state={state} busy={busy} perform={performAction} />}
      {commenting && <CommentsSheet episodeId={episodeId} close={closeComments} added={addedComment} />}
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
