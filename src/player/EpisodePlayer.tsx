import { useErrorAlert } from '../loading/useErrorAlert';
import { ReloadPlayback } from './PlaybackIcon';
import { useVip } from '../services/VipMembership';
import { ControlLayer, usePlayerControls } from './PlayerControls';
import { SeriesIntro } from './SeriesIntro';
import { useNextSeries, type SeriesTarget } from './useNextSeries';
import { UnlockEpisode } from './UnlockEpisode';
import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { EpisodeTransition } from './EpisodeTransition';
import { VideoLoader } from '../loading/VideoLoader';
import { getPlayback, type Playback } from '../services/playback';
import { colors } from '../theme/colors';
import { QualityMenu, type QualityControl } from './QualityMenu';
import { EpisodeActions } from './EpisodeActions';
import { VideoSurface } from './VideoSurface';
import type { Episode } from '../services/drama';
import { WatchProgress } from './watchProgress';

type EpisodeProps = {
  speed: number;
  setSpeed: (speed: number) => void;
  vipExpiry: string;
  final: boolean;
  publish?: (target?: SeriesTarget) => void;
  introTitle?: string;
  automatic: boolean;
  onStarted?: () => void;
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
export function EpisodePlayer({ speed, setSpeed, vipExpiry, final, publish, introTitle, automatic, onStarted, episode, dramaId, initialPosition, next, suspended,
  coverUrl, synopsis, openEpisodes, setQualityControl }: EpisodeProps) {
  const { timer } = usePlayerControls();
  const { update, adjustCoins } = useVip();
  const [openingTitle] = useState(introTitle);
  const [spent, setSpent] = useState(0);
  // Publish the confirmed debit without fetching the profile again.
  function recordSpend(amount: number) {
    setSpent(amount);
    adjustCoins(-amount);
  }
  // Only the initial request after autoplay or a forward swipe can spend coins.
  const [autoUnlock] = useState(automatic);
  const [rendered, setRendered] = useState(false);

  // Show the confirmed debit once the first frame is visible.
  useEffect(() => {
    if (!rendered || !spent) return;
    const timeout = setTimeout(() => setSpent(0), 1500);
    return () => clearTimeout(timeout);
  }, [rendered, spent]);

  // Keep the poster visible through URL retrieval and decoder startup.
  function revealVideo() {
    if (!rendered) onStarted?.();
    setRendered(true);
  }

  const episodeId = episode._id;
  const continuation = useNextSeries(dramaId, final && rendered, publish);
  const [choosingQuality, setChoosingQuality] = useState(false);
  const wantsPlayback = useRef(true);
  // Create a single tracker for the active episode.
  const [progress, setProgress] = useState(() => new WatchProgress(initialPosition));
  const [source, setSource] = useState<Playback>();
  const [failure, setFailure] = useState('');
  useErrorAlert(failure !== 'UNLOCK_REQUIRED' && failure !== 'PREVIOUS_EPISODE_REQUIRED' && failure);
  const [attempt, setAttempt] = useState(0);
  const playbackId = useRef<string | undefined>(undefined);

  // Restore navigation for playback errors, locks and exhausted previews.
  useEffect(() => {
    if (failure) timer.stop();
  }, [failure, timer]);

  // Request a fresh URL whenever a new attempt begins.
  useEffect(() => {
    const controller = new AbortController();

    // Ignore stale responses when navigation or a retry cancels the request.
    async function loadPlayback() {
      try {
        const result = await getPlayback(episodeId, controller.signal, playbackId.current, autoUnlock && attempt === 0, recordSpend);
        if (controller.signal.aborted) return;
        if (result.vipUntil) update(result);
        playbackId.current = result.playbackId;
        setSource(result);
      } catch (error) {
        if (controller.signal.aborted) return;
        const code = axios.isAxiosError(error) && error.response?.data?.code;
        if (code === 'PREVIOUS_EPISODE_REQUIRED') return setFailure(code);
        if (code === 'LOW_BALANCE') return setFailure('UNLOCK_REQUIRED');
        if (code === 'UNLOCK_REQUIRED') return setFailure(code);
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
  }, [episodeId, attempt, autoUnlock]);

  // Reauthorize long playback once per URL, keeping progress and the same playback ID.
  useEffect(() => {
    if (!source || failure || suspended || !rendered || !source.playbackId) return;
    const expiry = Date.parse(source.expiresAt);
    if (!Number.isFinite(expiry) || (source.vipUntil && Date.parse(source.vipUntil) <= expiry + 1000)) return;
    const remaining = expiry - Date.now();
    if (remaining < 10000 && attempt > 0) return;
    const timeout = setTimeout(retry, Math.max(0, remaining - 10000));
    return () => clearTimeout(timeout);
  }, [source, failure, suspended, rendered]);

  // Refresh access when the current VIP pass expires during playback.
  useEffect(() => {
    if (!source?.vipUntil) return;
    const remaining = Date.parse(source.vipUntil) - Date.now();
    if (remaining <= 0 || remaining > 2147483647) return;
    const expiry = setTimeout(() => {
      timer.stop();
      retry();
    }, Math.max(0, remaining));
    return () => clearTimeout(expiry);
  }, [source?.vipUntil, timer]);

  // Refresh the signed adaptive playlist after a pass activates during playback.
  useEffect(() => {
    if (!vipExpiry || Date.parse(vipExpiry) <= Date.now()) return;
    if (failure === 'UNLOCK_REQUIRED' || (source && !source.vipUntil)) retry();
  }, [vipExpiry]);

  // Replace the failed native player and request a newly signed playlist.
  function retry() {
    setRendered(false);
    setSource(undefined);
    setFailure('');
    setAttempt(attempt + 1);
  }

  // An explicit replay begins a new playback rather than renewing the old URL.
  function replay() {
    continuation.cancel();
    wantsPlayback.current = true;
    playbackId.current = undefined;
    setProgress(new WatchProgress(0));
    retry();
  }

  // Avoid exposing signed URLs in native error messages.
  function showPlaybackError() {
    setFailure('Playback interrupted. Check your connection and try again.');
  }

  const qualityMenu = source && <QualityMenu speed={speed} setSpeed={setSpeed} episodeId={episodeId} source={source} visible={choosingQuality}
    setControl={setQualityControl} setVisible={setChoosingQuality} reload={retry} />;

  if (failure === 'UNLOCK_REQUIRED') {
    return <EpisodeTransition ready><View style={styles.unlockOverlay}><UnlockEpisode onSpent={recordSpend} number={episode.episodeNumber} episodeId={episodeId} retry={retry} /></View></EpisodeTransition>;
  }
  if (failure === 'PREVIOUS_EPISODE_REQUIRED') {
    return <EpisodeTransition ready><View style={[styles.center, styles.overlay]}>
      <Text style={styles.label}>Start episode {episode.episodeNumber - 1} first.</Text>
      <Pressable accessibilityRole="button" onPress={openEpisodes} style={styles.button}>
        <Text style={styles.label}>Choose episode</Text>
      </Pressable>
    </View></EpisodeTransition>;
  }
  if (failure) {
    return <EpisodeTransition ready>
      {qualityMenu}
      <ReloadPlayback retry={retry} />
    </EpisodeTransition>;
  }
  const episodeNumber = episode.episodeNumber;
  return <>
    {source && <EpisodeTransition ready={rendered}><VideoSurface rendered={rendered} speed={speed} onFirstFrame={revealVideo} synopsis={synopsis}
      title={episode.title?.trim() || 'Episode ' + episode.episodeNumber}
      source={source} session={{ progress, dramaId, episodeNumber, thumbnailUrl: episode.thumbnailUrl, playbackId: source.playbackId }} onError={showPlaybackError}
      next={final ? continuation.continueSeries : next} replay={replay} wantsPlayback={wantsPlayback} suspended={suspended || choosingQuality} /></EpisodeTransition>}
    {!rendered && <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Show controls" onPress={timer.reveal}>
      <VideoLoader />
    </Pressable>}
    {qualityMenu}
    {openingTitle && <SeriesIntro title={openingTitle} loading={!rendered} />}
    {rendered && spent > 0 && <Text pointerEvents="none" accessibilityLiveRegion="polite"
      style={[styles.label, styles.debit]}>{'-' + spent + ' coins'}</Text>}
    {!!continuation.message && <Text pointerEvents="none" style={[styles.label, { position: 'absolute',
      top: '30%', left: 24, right: 64 }]}>{continuation.message}</Text>}
    <ControlLayer><EpisodeActions started={rendered} coverUrl={coverUrl} synopsis={synopsis} thumbnailUrl={episode.thumbnailUrl} episodeId={episodeId} dramaId={dramaId} number={episode.episodeNumber} /></ControlLayer>
  </>;
}

const styles = StyleSheet.create({
  debit: { position: 'absolute', bottom: '22%', alignSelf: 'center', backgroundColor: colors.ink + 'D9',
    borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, overflow: 'hidden' },
  unlockOverlay: { flex: 1, backgroundColor: colors.playerBlack + 'A6' },
  overlay: { flex: 1, justifyContent: 'center', backgroundColor: colors.playerBlack },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 18, padding: 24 },
  button: { paddingVertical: 12, paddingHorizontal: 18, borderRadius: 24, backgroundColor: colors.primary },
  label: { color: colors.background, fontSize: 16, fontWeight: '700', textAlign: 'center',
    textShadowColor: colors.ink, textShadowRadius: 4 },
});
