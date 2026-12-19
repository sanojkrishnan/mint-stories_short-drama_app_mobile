import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVip } from '../services/VipMembership';
import { VipBadge } from '../screens/VipPlans';
import { ControlLayer, PlayerControls, usePlayerControls } from './PlayerControls';
import { PlayerVip } from './PlayerVip';
import { useState } from 'react';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { useIsFocused } from '@react-navigation/native';
import { Pressable, StatusBar, View } from 'react-native';
import type { PlayerProps } from '../navigation/HomeStack';
import { colors } from '../theme/colors';
import { QualityButton, type QualityControl } from './QualityMenu';
import { EpisodePager } from './EpisodePager';
import type { Episode } from '../services/drama';
import { EpisodePlayer } from './EpisodePlayer';

// Unmount the entire playback session on blur so expo-video releases its resources.
export function PlayerScreen(props: PlayerProps) {
  const focused = useIsFocused();
  return focused ? <PlayerControls continued={props.route.params.continued}><FocusedPlayer {...props} /></PlayerControls> : null;
}

// Keep navigation controls accessible over the full-screen video.
function FocusedPlayer({ route, navigation }: PlayerProps) {
  usePreventScreenCapture(route.key);
  const { timer } = usePlayerControls();
  const insets = useSafeAreaInsets();
  const { pass } = useVip();
  const [speed, setSpeed] = useState(1);
  const [vipOpen, setVipOpen] = useState(false);
  const [vipExpiry, setVipExpiry] = useState('');
  const [commenting, setCommenting] = useState(false);
  const [qualityControl, setQualityControl] = useState<QualityControl>();
  const { coverUrl, synopsis } = route.params;
  const { episodes, total, episodeNumber, dramaId, positionSeconds } = route.params;

  // Give each active page an independent signed playback session.
  function renderPlayer(episode: Episode, next: () => void, suspended: boolean,
    openEpisodes: () => void) {
    return <EpisodePlayer speed={speed} setSpeed={setSpeed} final={episode.episodeNumber === total} key={episode._id} episode={episode} dramaId={dramaId}
      commenting={commenting} setCommenting={setCommenting} setQualityControl={setQualityControl}
      synopsis={synopsis} openEpisodes={openEpisodes}
      initialPosition={episode.episodeNumber === episodeNumber ? positionSeconds : 0}
      vipExpiry={vipExpiry} next={next} suspended={suspended || vipOpen} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.ink }} onTouchStart={timer.interact}>
      <StatusBar barStyle="light-content" />
      <EpisodePager eligible={route.params.eligible} coverUrl={coverUrl} title={route.params.seriesTitle} commenting={commenting} dramaId={dramaId} back={navigation.goBack} episodes={episodes} total={total} initialNumber={episodeNumber} renderPlayer={renderPlayer} />
      {pass === null && <Pressable accessibilityRole="button" accessibilityLabel="View VIP passes" onPress={() => { timer.reveal(); setVipOpen(true); }}
        style={{ position: 'absolute', top: insets.top, right: insets.right + 78, height: 56, justifyContent: 'center' }}>
        <VipBadge />
      </Pressable>}
      {vipOpen && !pass && <PlayerVip close={() => setVipOpen(false)} activate={setVipExpiry} />}
      {qualityControl && <ControlLayer><QualityButton control={qualityControl} /></ControlLayer>}
    </View>
  );
}
