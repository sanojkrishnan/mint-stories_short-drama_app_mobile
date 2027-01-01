import { usePurchaseAccess } from '../screens/usePurchaseAccess';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useVip } from '../services/VipMembership';
import { VipBadge } from '../screens/VipPlans';
import { PlayerControls, usePlayerControls } from './PlayerControls';
import { PlayerVip } from './PlayerVip';
import { opensPlayer } from './playerRoute';
import { PlayerTransition } from './PlayerTransition';
import { useState } from 'react';
import { usePreventScreenCapture } from 'expo-screen-capture';
import { useIsFocused } from '@react-navigation/native';
import { Animated, Pressable, StatusBar, View } from 'react-native';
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

// Release the playback session as soon as navigation loses focus.
export function PlayerScreen(props: PlayerProps | ForYouProps) {
  const focused = useIsFocused();
  if (!focused) return null;
  const params = props.route.params;
  const animate = opensPlayer(params);
  return (
    <PlayerTransition animate={animate}>
      {entered => (
        <PlayerControls continued={params?.continued}>
          <FocusedPlayer {...props} playbackActive={entered} />
        </PlayerControls>
      )}
    </PlayerTransition>
  );
}

// Keep navigation controls accessible over the full-screen video.
function FocusedPlayer({ route, navigation, playbackActive }: (PlayerProps | ForYouProps) & { playbackActive: boolean }) {
  usePreventScreenCapture(route.key);
  const { timer, opacity } = usePlayerControls();
  // Reclaim the menu space as the details button fades away.
  const vipOffset = opacity.interpolate({ inputRange: [0, 1], outputRange: [0, -52] });
  const insets = useSafeAreaInsets();
  const { pass, profile } = useVip();
  const canPurchase = usePurchaseAccess();
  const [introduced, setIntroduced] = useState<string>();
  const [speed, setSpeed] = useState(1);
  const [store, setStore] = useState<'vip' | 'coins'>();
  const [vipExpiry, setVipExpiry] = useState('');
  const [qualityControl, setQualityControl] = useState<QualityControl>();
  const series = route.name === 'Player' ? route.params : undefined;

  // Give each active page an independent signed playback session.
  function renderPlayer(episode: Episode, next: () => void, suspended: boolean,
    openEpisodes: () => void, options: { publish?: (target?: SeriesTarget) => void; onStarted?: () => void; opener?: Drama; automatic?: boolean }) {
    const { opener, onStarted, automatic = false } = options;
    const dramaId = opener?._id ?? series?.dramaId;
    if (!playbackActive || !dramaId) return null;
    return <EpisodePlayer speed={speed} setSpeed={setSpeed} final={episode.episodeNumber === series?.total}
      publish={options.publish} introTitle={series?.continued && introduced !== dramaId && episode.episodeNumber === 1 ? series.seriesTitle : undefined}
      key={episode._id} automatic={automatic} episode={episode} dramaId={dramaId} onStarted={() => { setIntroduced(dramaId); onStarted?.(); }}
      setQualityControl={setQualityControl}
      coverUrl={opener?.coverUrl ?? series?.coverUrl} synopsis={opener?.synopsis ?? series?.synopsis} openEpisodes={openEpisodes}
      initialPosition={episode.episodeNumber === series?.episodeNumber ? series.positionSeconds : 0}
      vipExpiry={vipExpiry} next={next} suspended={suspended || !!store} />;
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.playerBlack }} onTouchStart={timer.interact}>
      <View style={{ flex: 1, overflow: 'hidden', borderBottomLeftRadius: 22, borderBottomRightRadius: 22 }}>
        <OfferDrawerHost>
          <StatusBar barStyle="light-content" />
          {series ? <EpisodePager key={series.dramaId} continued={series.continued} featuredCoverUrl={series.featuredCoverUrl} eligible={series.eligible} requiresUnlock={series.requiresUnlock} coverUrl={series.coverUrl} title={series.seriesTitle}
            dramaId={series.dramaId} back={navigation.goBack} episodes={series.episodes}
            total={series.total} initialNumber={series.episodeNumber} renderPlayer={renderPlayer} />
            : <ForYouPager renderPlayer={renderPlayer} />}
          {pass === null && <Animated.View style={{ position: 'absolute', top: insets.top,
            right: insets.right + 6, transform: [{ translateX: vipOffset }] }}>
            <Pressable accessibilityRole="button" accessibilityLabel="View VIP passes"
              onPress={() => { timer.reveal(); if (canPurchase()) setStore('vip'); }}
              style={{ height: 56, justifyContent: 'center' }}>
              <VipBadge />
            </Pressable>
          </Animated.View>}
          {store && !pass && <PlayerVip coinsOnly={store === 'coins'} close={() => setStore(undefined)} activate={setVipExpiry} />}
        </OfferDrawerHost>
      </View>
      <PlaybackBar speed={speed} control={qualityControl}
        guest={profile?.type === 'guest'} buyCoins={pass === null ? () => { if (canPurchase()) setStore('coins'); } : undefined} />
    </View>
  );
}
