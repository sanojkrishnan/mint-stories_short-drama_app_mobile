import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVip } from '../services/VipMembership';
import { VipBadge } from '../screens/VipPlans';
import { PlayerControls, usePlayerControls } from './PlayerControls';
import { PlayerVip } from './PlayerVip';
import { useState } from 'react';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { useIsFocused } from '@react-navigation/native';
import { Pressable, StatusBar, View } from 'react-native';
import { ForYouPager } from './ForYouPager';
import type { Drama } from '../services/home';
import type { ForYouProps, PlayerProps } from '../navigation/HomeStack';
import { colors } from '../theme/colors';
import { PlaybackBar, type QualityControl } from './QualityMenu';
import { OfferDrawerHost } from './OfferDrawerHost';
import { EpisodePager } from './EpisodePager';
import type { Episode } from '../services/drama';
import type { SeriesTarget } from './useNextSeries';
import { EpisodePlayer } from './EpisodePlayer';

// Unmount the entire playback session on blur so expo-video releases its resources.
export function PlayerScreen(props: PlayerProps | ForYouProps) {
  const focused = useIsFocused();
  return focused ? (
    <PlayerControls continued={props.route.params?.continued}>
      <FocusedPlayer {...props} />
    </PlayerControls>
  ) : null;
}

// Keep navigation controls accessible over the full-screen video.
function FocusedPlayer({ route, navigation }: PlayerProps | ForYouProps) {
  usePreventScreenCapture(route.key);
  const { timer } = usePlayerControls();
  const insets = useSafeAreaInsets();
  const { pass } = useVip();
  const [introduce, setIntroduce] = useState(Boolean(route.params?.continued));
  const [speed, setSpeed] = useState(1);
  const [store, setStore] = useState<'vip' | 'coins'>();
  const [vipExpiry, setVipExpiry] = useState('');
  const [commenting, setCommenting] = useState(false);
  const [qualityControl, setQualityControl] = useState<QualityControl>();
  const series = route.name === 'Player' ? route.params : undefined;

  // Give each active page an independent signed playback session.
  function renderPlayer(episode: Episode, next: () => void, suspended: boolean,
    openEpisodes: () => void, options: { publish?: (target?: SeriesTarget) => void; onStarted?: () => void; opener?: Drama; automatic?: boolean }) {
    const { opener, onStarted, automatic = false } = options;
    const dramaId = opener?._id ?? series?.dramaId;
    if (!dramaId) return null;
    return <EpisodePlayer speed={speed} setSpeed={setSpeed} final={episode.episodeNumber === series?.total}
      publish={options.publish} introTitle={introduce && episode.episodeNumber === 1 ? series?.seriesTitle : undefined}
      key={episode._id} automatic={automatic} episode={episode} dramaId={dramaId} onStarted={() => { setIntroduce(false); onStarted?.(); }}
      commenting={commenting} setCommenting={setCommenting} setQualityControl={setQualityControl}
      coverUrl={opener?.coverUrl ?? series?.coverUrl} synopsis={opener?.synopsis ?? series?.synopsis} openEpisodes={openEpisodes}
      initialPosition={episode.episodeNumber === series?.episodeNumber ? series.positionSeconds : 0}
      vipExpiry={vipExpiry} next={next} suspended={suspended || !!store} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.playerBlack }} onTouchStart={timer.interact}>
      <View style={{ flex: 1 }}>
        <OfferDrawerHost>
          <StatusBar barStyle="light-content" />
          {series ? <EpisodePager featuredCoverUrl={series.featuredCoverUrl} eligible={series.eligible} requiresUnlock={series.requiresUnlock} coverUrl={series.coverUrl} title={series.seriesTitle}
            commenting={commenting} dramaId={series.dramaId} back={navigation.goBack} episodes={series.episodes}
            total={series.total} initialNumber={series.episodeNumber} renderPlayer={renderPlayer} />
            : <ForYouPager commenting={commenting} renderPlayer={renderPlayer} />}
          {pass === null && <Pressable accessibilityRole="button" accessibilityLabel="View VIP passes" onPress={() => { timer.reveal(); setStore('vip'); }}
            style={{ position: 'absolute', top: insets.top, right: insets.right + 58, height: 56, justifyContent: 'center' }}>
            <VipBadge />
          </Pressable>}
          {store && !pass && <PlayerVip coinsOnly={store === 'coins'} close={() => setStore(undefined)} activate={setVipExpiry} />}
        </OfferDrawerHost>
      </View>
      <PlaybackBar speed={speed} control={qualityControl}
        buyCoins={pass === null ? () => setStore('coins') : undefined} />
    </View>
  );
}
