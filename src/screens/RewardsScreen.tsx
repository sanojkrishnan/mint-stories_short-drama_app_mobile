import { useAdCooldown } from '../services/adCooldown';
import Constants from 'expo-constants';
import { CoinCelebration, RewardBlurTarget } from './CoinCelebration';
import { RewardButton, TaskCard } from './RewardButtons';
import { useRewardClaims } from './useRewardClaims';
import { useErrorAlert } from '../loading/useErrorAlert';
import { SectionBoundary } from '../loading/SectionBoundary';
import { MintCoinLoader } from '../loading/MintCoinLoader';
import { useVip } from '../services/VipMembership';
import { GooglePlayRating } from './GooglePlayRating';
import { VipPlans } from './VipPlans';
import { StoreOffers } from './StoreOffers';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { useIsFocused, useNavigation, useRoute, type RouteProp, type NavigationProp } from '@react-navigation/native';
import { ScrollView, Text, View, Pressable, Linking, Share, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import axios from 'axios';
import { apiClient } from '../services/apiClient';
import { getWallet, watchAd, type Task, type Wallet } from '../services/rewards';
import { ScreenHeader } from './ScreenHeader';
import { usePalette } from '../theme/ThemeProvider';
import { MintCoin, mintAmount } from '../theme/MintCoin';
import { colors } from '../theme/colors';

type Tabs = { Profile: undefined; Rewards: { showTasks?: boolean } | undefined };
// Active members see their pass instead of mounting the task and purchase flows.
export function RewardsScreen() {
  const { pass, profile, refresh } = useVip();
  const { surface } = usePalette();
  const [retrying, setRetrying] = useState(false);
  const [failed, setFailed] = useState(false);
  useErrorAlert(!retrying && !profile && pass === null && 'Could not load your account.', retryAccount);

  // Retry membership only, without submitting a task or starting checkout.
  async function retryAccount() {
    setRetrying(true);
    try { await refresh(); } catch { setFailed(true); } finally { setRetrying(false); }
  }

  if (pass === undefined || retrying) return <View style={{ flex: 1, backgroundColor: surface }}><MintCoinLoader overlay /></View>;
  if (!pass && !profile) return <View style={{ flex: 1, justifyContent: 'center', padding: 20 }}>
    <Text accessibilityRole="alert" style={{ color: colors.primary }}>
      {failed ? 'Still unable to load your account. Check your connection.' : 'Could not load your account.'}
    </Text>
    <RewardButton title="Retry loading account" onPress={retryAccount} />
  </View>;
  if (!pass) return <EarnRewards key={profile?.id} />;
  return <SafeAreaView edges={['left', 'right']} style={{ flex: 1, backgroundColor: surface }}>
    <ScreenHeader title="VIP Pass" />
    <ScrollView contentContainerStyle={{ padding: 20 }}>
      <SectionBoundary label="VIP pass"><VipPlans products={[]} vipStartedAt={pass.vipStartedAt} vipUntil={pass.vipUntil} /></SectionBoundary>
    </ScrollView>
  </SafeAreaView>;
}

// Keep the wallet mounted while switching tabs.
function EarnRewards() {
  const { width } = useWindowDimensions();
  const padding = width < 350 ? 12 : 20;
  const { update, profile } = useVip();
  const focused = useIsFocused();
  const navigation = useNavigation<NavigationProp<Tabs, 'Rewards'>>();
  const route = useRoute<RouteProp<Tabs, 'Rewards'>>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [tasksTop, setTasksTop] = useState<number>();
  const { text, surface } = usePalette();
  const [wallet, setWallet] = useState<Wallet>();
  const cooldown = useAdCooldown(wallet?.userId);
  const [purchasing, setPurchasing] = useState(false);
  const active = useRef(new Set<string>());
  const latestRead = useRef(0);
  const exclusiveAction = useRef(false);
  const [pending, setPending] = useState(new Set<string>());
  const [message, setMessage] = useState('');
  const blurTarget = useRef<ComponentRef<typeof View>>(null);
  const { rows, collect, collecting, celebration, dismiss, daily } = useRewardClaims(wallet, acceptWallet, setMessage);
  const busy = !!collecting || purchasing || pending.size > 0;
  const exclusive = !!collecting || purchasing || pending.has('checkin') ||
    wallet?.tasks.some(task => task.kind === 'ad' && pending.has(task._id));
  useErrorAlert(message, () => run());

  // Jump directly to earning tasks when opening Rewards from a locked episode.
  useEffect(() => {
    if (!focused || !route.params?.showTasks || tasksTop === undefined || !wallet || busy) return;
    scroll.current?.scrollTo({ y: tasksTop, animated: true });
    navigation.setParams({ showTasks: false });
  }, [focused, route.params?.showTasks, tasksTop, wallet, busy, navigation]);

  // Reuse the result of a completed action across the app.
  function acceptWallet(next: Wallet) {
    update(next);
    setWallet(next);
  }

  // Read confirmed task progress for the current viewer.
  async function run(task?: Task | 'checkin') {
    const key = task === 'checkin' ? task : task?._id ?? 'refresh';
    const requiresExclusiveAccess = task === 'checkin' || task?.kind === 'ad';
    if (collecting || purchasing || exclusiveAction.current || active.current.has(key) ||
      (requiresExclusiveAccess && active.current.size)) return;
    exclusiveAction.current = requiresExclusiveAccess;
    active.current.add(key);
    setPending(new Set(active.current));
    let recorded = false;
    let read = 0;
    setMessage('');
    try {
      if (task === 'checkin') {
        if (wallet?.checkin.claimed) return acceptWallet(await watchAd(wallet, 'checkin', wallet.checkin.date));
        await apiClient.post('/rewards/checkin', {});
      } else if (task?.kind === 'ad' && wallet) {
        return acceptWallet(await watchAd(wallet, 'task', task._id));
      } else if (task) {
        if (task.builtin === 'share') {
          const packageName = Constants.expoConfig?.android?.package ?? 'com.voxmint.mintstories';
          const link = task.url || 'https://play.google.com/store/apps/details?id=' + encodeURIComponent(packageName);
          const response = await Share.share({ message: 'Watch Mint Stories with me! ' + link });
          if (response.action !== Share.sharedAction) return;
        } else {
          if (!task.url) throw new Error('This link is unavailable.');
          await Linking.openURL(task.url);
        }
        await apiClient.post('/rewards/claim', { taskId: task._id, queue: task.queue, opened: true });
      }
      recorded = !!task;
      read = ++latestRead.current;
      const latest = await getWallet();
      if (read === latestRead.current) acceptWallet(latest);
    } catch (error) {
      if (read && read !== latestRead.current) return;
      if (recorded) return setMessage('Reward recorded. Tap Refresh rewards to update your balance.');
      setMessage(axios.isAxiosError(error) ? error.response?.data?.message || 'Please retry.'
        : error instanceof Error ? error.message : 'Please retry.');
    } finally {
      active.current.delete(key);
      exclusiveAction.current = false;
      setPending(new Set(active.current));
    }
  }

  // Load once per account. Cooldowns and tab focus do not trigger network calls.
  useEffect(() => { void run(); }, []);

  return <SafeAreaView edges={['left', 'right']} style={{ flex: 1, backgroundColor: surface }}>
    <RewardBlurTarget ref={blurTarget} style={{ flex: 1 }}>
    <ScreenHeader title="Rewards" balance={profile?.coins ?? null} />
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled"
    contentContainerStyle={{ padding, paddingTop: 16, gap: 16 }}>
    {wallet && <>
      <Pressable accessibilityRole="button" accessibilityHint="Scroll to Earn Mint Coins"
        onPress={() => scroll.current?.scrollTo({ y: tasksTop ?? 0, animated: true })}
        style={{ backgroundColor: colors.primary, borderRadius: 20, padding: 20, gap: 6 }}>
        <Text style={{ color: colors.background, fontWeight: '600' }}>Available balance</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <MintCoin size={46} />
          <Text adjustsFontSizeToFit numberOfLines={1} style={{ flex: 1, color: colors.background,
            fontSize: 26, fontWeight: '800' }}>{mintAmount(profile?.coins ?? wallet.coins)}</Text>
        </View>
        <Text style={{ color: colors.background }}>
          Up to {wallet.freeEpisodes} free episodes per series, then {mintAmount(wallet.price)} or ads
        </Text>
      </Pressable>
      {wallet.checkin?.coins.length === 7 && <View style={{ gap: 10 }}>
        <Text style={{ color: text, fontWeight: '700', fontSize: 18 }}>Daily check-in</Text>
        <View style={{ flexDirection: 'row', gap: 3 }}>
          {wallet.checkin.coins.map((coins, index) => {
            const current = index + 1 === wallet.checkin.day;
            const done = index + 1 < wallet.checkin.day || (current && wallet.checkin.claimed);
            return <View key={index} style={{ flex: 1, alignItems: 'center', paddingVertical: 10,
              backgroundColor: colors.primary + (current ? '35' : '12'), borderRadius: 10, gap: 5 }}>
              <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: text, fontSize: 12 }}>Day {index + 1}</Text>
              <MintCoin size={22} />
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: text, fontWeight: '700' }}>
                {done ? 'Done' : '+' + coins}
              </Text>
            </View>;
          })}
        </View>
        <RewardButton claim={!!daily} title={daily ? 'Claim' : !wallet.checkin.claimed
          ? 'Check in for ' + mintAmount(wallet.checkin.coins[wallet.checkin.day - 1])
          : cooldown ? 'Watch ad in ' + cooldown + 's'
          : wallet.checkin.bonus.count >= wallet.checkin.bonus.limit ? 'All bonuses earned'
          : 'Watch ad for +' + mintAmount(wallet.checkin.coins[wallet.checkin.day - 1]) +
            ' (' + wallet.checkin.bonus.count + '/' + wallet.checkin.bonus.limit + ')'}
          disabled={!daily && wallet.checkin.claimed && (cooldown > 0 || wallet.checkin.bonus.count >= wallet.checkin.bonus.limit)}
          pending={daily ? collecting === daily._id : pending.has('checkin')} locked={busy}
          onPress={() => daily ? collect(daily) : run('checkin')} />
      </View>}
      <SectionBoundary label="store offers"><StoreOffers wallet={wallet} text={text} busy={busy} setBusy={setPurchasing} confirmed={setWallet} /></SectionBoundary>
      <View onLayout={event => setTasksTop(event.nativeEvent.layout.y)} style={{ gap: 16 }}>
      {rows.length > 0 && <Text style={{ color: text, fontSize: 20, fontWeight: '700' }}>Earn Mint Coins</Text>}
      {rows.map(({ task, receipt }) => <SectionBoundary key={task._id} label="this task">
        <TaskCard cooldown={cooldown} claim={!!receipt} task={task} pending={receipt ? collecting === receipt._id : pending.has(task._id)}
          busy={receipt ? !!busy : !!exclusive || pending.has(task._id) || (task.kind === 'ad' && !!busy)}
          submit={() => receipt ? collect(receipt) : run(task)} />
      </SectionBoundary>)}
      </View>
    </>}
    {!!message && <Text accessibilityRole="alert" style={{ color: text }}>{message}</Text>}
    <RewardButton title="Refresh rewards" secondary pending={pending.has('refresh')}
      locked={exclusive || pending.has('refresh')} onPress={() => run()} />
    <GooglePlayRating />
    </ScrollView>
    </RewardBlurTarget>
    {celebration !== undefined && <CoinCelebration target={blurTarget} coins={celebration} dismiss={dismiss} />}
    {busy && !wallet && <MintCoinLoader overlay />}
  </SafeAreaView>;
}
