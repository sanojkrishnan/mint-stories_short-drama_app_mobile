import { UnlockEpisode } from './UnlockEpisode';
import { useEffect, useRef, useState } from 'react';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { useIsFocused } from '@react-navigation/native';
import axios from 'axios';
import { ActivityIndicator, Pressable, StatusBar, StyleSheet, Text, View } from 'react-native';
import { EpisodePoster } from './EpisodePoster';
import type { PlayerProps } from '../navigation/HomeStack';
import { getPlayback, type Playback } from '../services/playback';
import { colors } from '../theme/colors';
import { QualityButton, QualityMenu, type QualityControl } from './QualityMenu';
import { EpisodeActions } from './EpisodeActions';
import { VideoSurface } from './VideoSurface';
import { EpisodePager } from './EpisodePager';
import type { Episode } from '../services/drama';
import { WatchProgress } from './watchProgress';

// Unmount the entire playback session on blur so expo-video releases its resources.
export function PlayerScreen(props: PlayerProps) {
  const focused = useIsFocused();
  return focused ? <FocusedPlayer {...props} /> : null;
}

// Keep navigation controls accessible over the full-screen video.
function FocusedPlayer({ route, navigation }: PlayerProps) {
  usePreventScreenCapture(route.key);
  const [commenting, setCommenting] = useState(false);
  const [qualityControl, setQualityControl] = useState<QualityControl>();
  const { coverUrl, synopsis } = route.params;
  const { episodes, total, episodeNumber, dramaId, positionSeconds } = route.params;

  // Give each active page an independent signed playback session.
  function renderPlayer(episode: Episode, next: () => void, suspended: boolean,
    openEpisodes: () => void) {
    return <EpisodePlayer key={episode._id} episode={episode} dramaId={dramaId}
      commenting={commenting} setCommenting={setCommenting} setQualityControl={setQualityControl}
      coverUrl={coverUrl} synopsis={synopsis} openEpisodes={openEpisodes}
      initialPosition={episode.episodeNumber === episodeNumber ? positionSeconds : 0}
      next={next} suspended={suspended} />;
  }

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="light-content" />
      <EpisodePager commenting={commenting} dramaId={dramaId} back={navigation.goBack} episodes={episodes} total={total} initialNumber={episodeNumber} renderPlayer={renderPlayer} />
      {qualityControl && <QualityButton control={qualityControl} />}
    </View>
  );
}

type EpisodeProps = {
  commenting: boolean;
  setCommenting: (open: boolean) => void;
  dramaId: string;
  episode: Episode;
  setQualityControl: (control?: QualityControl) => void;
  coverUrl?: string;
  synopsis?: string;
  openEpisodes: () => void;
  initialPosition: number;
  next: () => void;
  suspended: boolean;
};

// Keep the playback ID and measured progress across retries.
function EpisodePlayer({ commenting, setCommenting, episode, dramaId, initialPosition, next, suspended, coverUrl,
  synopsis, openEpisodes, setQualityControl }: EpisodeProps) {
  const [rendered, setRendered] = useState(false);

  // Keep the poster visible through URL retrieval and decoder startup.
  function revealVideo() {
    setRendered(true);
  }

  const episodeId = episode._id;
  const [choosingQuality, setChoosingQuality] = useState(false);
  const wantsPlayback = useRef(true);
  // Create a single tracker for the active episode.
  const [progress, setProgress] = useState(() => new WatchProgress(initialPosition));
  const [source, setSource] = useState<Playback>();
  const [failure, setFailure] = useState('');
  const [attempt, setAttempt] = useState(0);
  const playbackId = useRef<string | undefined>(undefined);

  // Request a fresh URL whenever a new attempt begins.
  useEffect(() => {
    const controller = new AbortController();

    // Ignore stale responses when navigation or a retry cancels the request.
    async function loadPlayback() {
      try {
        const result = await getPlayback(episodeId, controller.signal, playbackId.current);
        if (controller.signal.aborted) return;
        playbackId.current = result.playbackId;
        setSource(result);
      } catch (error) {
        if (controller.signal.aborted) return;
        const code = axios.isAxiosError(error) && error.response?.data?.code;
        if (code === 'GUEST_LIMIT' || code === 'UNLOCK_REQUIRED') return setFailure(code);
        if (code === 'UNKNOWN_PLAYBACK') {
          playbackId.current = undefined;
          // Preserve only the resume position when the server expires a session.
          setProgress((previous) => new WatchProgress(previous.position));
        }
        setFailure(code === 'EPISODE_NOT_READY' ? 'This episode is not ready yet.' : 'Could not load this episode.');
      }
    }

    void loadPlayback();
    // Cancel pending URL requests on blur.
    return () => controller.abort();
  }, [episodeId, attempt]);

  // Replace the failed native player and request a newly signed playlist.
  function retry() {
    setRendered(false);
    setSource(undefined);
    setFailure('');
    setAttempt(attempt + 1);
  }

  // An explicit replay begins a new playback rather than renewing the old URL.
  function replay() {
    wantsPlayback.current = true;
    playbackId.current = undefined;
    setProgress(new WatchProgress(0));
    retry();
  }

  // Avoid exposing signed URLs in native error messages.
  function showPlaybackError() {
    setFailure('Playback interrupted. Check your connection and try again.');
  }

  const qualityMenu = source && <QualityMenu episodeId={episodeId} source={source} visible={choosingQuality}
    setControl={setQualityControl} setVisible={setChoosingQuality} reload={retry} />;

  if (failure === 'GUEST_LIMIT' || failure === 'UNLOCK_REQUIRED') {
    return <UnlockEpisode guest={failure === 'GUEST_LIMIT'} episodeId={episodeId} retry={retry} />;
  }
  if (failure) {
    return (
      <View style={styles.center}>
        {qualityMenu}
        <Text accessibilityRole="alert" style={styles.label}>{failure}</Text>
        <Pressable accessibilityRole="button" onPress={retry} style={styles.button}>
          <Text style={styles.label}>Retry</Text>
        </Pressable>
      </View>
    );
  }
  const episodeNumber = episode.episodeNumber;
  return <>
    {source && <VideoSurface onFirstFrame={revealVideo} synopsis={synopsis}
      title={episode.title?.trim() || 'Episode ' + episode.episodeNumber}
      source={source} session={{ progress, dramaId, episodeNumber, playbackId: source.playbackId }} onError={showPlaybackError}
      next={next} replay={replay} wantsPlayback={wantsPlayback} suspended={suspended || commenting || choosingQuality} />}
    {!rendered && <EpisodePoster thumbnail={episode.thumbnailUrl} cover={coverUrl} />}
    {!rendered && <ActivityIndicator pointerEvents="none" style={StyleSheet.absoluteFill}
      accessibilityLabel="Loading episode" color={colors.background} />}
    {qualityMenu}
    <EpisodeActions openEpisodes={openEpisodes} episodeId={episodeId} dramaId={dramaId} number={episode.episodeNumber}
      commenting={commenting} setCommenting={setCommenting} />
  </>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ink },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 18, padding: 24 },
  button: { paddingVertical: 12, paddingHorizontal: 18, borderRadius: 24, backgroundColor: colors.primary },
  label: { color: colors.background, fontSize: 16, fontWeight: '700', textAlign: 'center',
    textShadowColor: colors.ink, textShadowRadius: 4 },
});
