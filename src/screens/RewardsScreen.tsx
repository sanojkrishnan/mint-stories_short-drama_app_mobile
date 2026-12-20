import { MintCoinLoader } from '../loading/MintCoinLoader';
import { useVip, type Membership } from '../services/VipMembership';
import { ProfileSupport } from './ProfileSupport';
import { VipPlans } from './VipPlans';
import { StoreOffers } from './StoreOffers';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { useIsFocused, useNavigation, useRoute, type RouteProp, type NavigationProp } from '@react-navigation/native';
import { ScrollView, Text, View, Pressable, Linking, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import axios from 'axios';
import { apiClient, type ApiResponse } from '../services/apiClient';
import { getWallet, watchAd, type Task, type Wallet } from '../services/rewards';
import { ScreenHeader } from './ScreenHeader';
import { usePalette } from '../theme/ThemeProvider';
import { MintCoin, mintAmount } from '../theme/MintCoin';
import { colors } from '../theme/colors';

type Tabs = { Profile: undefined; Rewards: { showTasks?: boolean } | undefined };
type Profile = Membership & { type: 'guest' | 'registered'; email?: string; phone?: string; remainingPreviews: number; displayName?: string };
// Active members see their pass instead of mounting the task and purchase flows.
export function RewardsScreen() {
  const { pass } = useVip();
  const { surface } = usePalette();
  if (pass === undefined) return <View style={{ flex: 1, backgroundColor: surface }} />;
  if (!pass) return <EarnRewards />;
  return <SafeAreaView edges={['left', 'right']} style={{ flex: 1, backgroundColor: surface }}>
    <ScreenHeader title="VIP Pass" />
    <ScrollView contentContainerStyle={{ padding: 20 }}>
      <VipPlans products={[]} vipStartedAt={pass.vipStartedAt} vipUntil={pass.vipUntil} />
    </ScrollView>
  </SafeAreaView>;
}

// Refresh available rewards and scheduled tasks whenever the Rewards tab opens.
function EarnRewards() {
  const { update } = useVip();
  const focused = useIsFocused();
  const navigation = useNavigation<NavigationProp<Tabs, 'Rewards'>>();
  const route = useRoute<RouteProp<Tabs, 'Rewards'>>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [tasksTop, setTasksTop] = useState<number>();
  const { text, surface } = usePalette();
  const [wallet, setWallet] = useState<Wallet>();
  const [welcome, setWelcome] = useState(false);
  const [guest, setGuest] = useState(false);
  const [busy, setBusy] = useState(true);
  const [message, setMessage] = useState('');

  // Jump directly to earning tasks when opening Rewards from a locked episode.
  useEffect(() => {
    if (!focused || !route.params?.showTasks || tasksTop === undefined || !wallet || busy) return;
    scroll.current?.scrollTo({ y: tasksTop, animated: true });
    navigation.setParams({ showTasks: false });
  }, [focused, route.params?.showTasks, tasksTop, wallet, busy, navigation]);

  // Read confirmed task progress or invite a guest to sign in.
  async function run(task?: Task | 'checkin') {
    setBusy(true);
    setMessage('');
    try {
      if (task === 'checkin') {
        const latest = await getWallet();
        if (latest.checkin.claimed) return setWallet(latest);
        if (!latest.vipUntil) return setWallet(await watchAd(latest, 'checkin', latest.checkin.date));
        await apiClient.post('/rewards/checkin', {});
      } else if (!task) {
        const current = (await apiClient.get<ApiResponse<Profile>>('/me')).data.data;
        update(current);
        if (current.vipUntil && Date.parse(current.vipUntil) > Date.now()) return;
        setWelcome(current.remainingPreviews > 0);
        setGuest(current.type === 'guest');
        if (current.type === 'guest') return setWallet(undefined);
      } else if (task.kind === 'ad' && wallet) {
        return setWallet(await watchAd(wallet, 'task', task._id));
      } else {
        if (task.builtin === 'invite' || task.builtin === 'share') {
          const response = await Share.share({ message: ('Watch Mint Stories with me! ' + (task.url || '')).trim() });
          if (response.action !== Share.sharedAction) return;
        } else {
          if (!task.url) throw new Error('This link is unavailable.');
          await Linking.openURL(task.url);
        }
        await apiClient.post('/rewards/claim', { taskId: task._id, queue: task.queue, opened: true });
      }
      const latest = await getWallet();
      update(latest);
      setWallet(latest);
    } catch (error) {
      setMessage(axios.isAxiosError(error) ? error.response?.data?.message || 'Please retry.'
        : error instanceof Error ? error.message : 'Please retry.');
    } finally { setBusy(false); }
  }

  // Avoid replacing an active ad session when returning to the app.
  useEffect(() => { if (focused) void run(); }, [focused]);

  // Keep the original deadline even if another action briefly disables refresh.
  const refreshAt = useMemo(() => {
    if (!wallet?.waits?.length) return;
    return Date.now() + Math.min(...wallet.waits.map(wait => wait.available)) - wallet.serverTime;
  }, [wallet]);

  // Ask the server for newly eligible links after the earliest cooldown.
  useEffect(() => {
    if (!focused || busy || !refreshAt || message) return;
    const timer = setTimeout(() => void run(), Math.max(250, refreshAt - Date.now() + 250));
    return () => clearTimeout(timer);
  }, [focused, refreshAt, busy, message]);

  return <SafeAreaView edges={['left', 'right']} style={{ flex: 1, backgroundColor: surface }}>
    <ScreenHeader title="Rewards" balance={guest ? 0 : wallet?.coins ?? null} />
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled"
    contentContainerStyle={{ padding: 20, paddingTop: 16, gap: 16 }}>
    {guest && <View style={{ backgroundColor: colors.primary + '12', borderRadius: 26, padding: 24,
      alignItems: 'center', gap: 14, borderWidth: 1, borderColor: colors.primary + '32' }}>
      <View style={{ backgroundColor: colors.primary + '18', borderRadius: 70, padding: 14, marginTop: 8 }}>
        <MintCoin size={90} />
      </View>
      <Text style={{ fontSize: 12, fontWeight: '800', letterSpacing: 1.5, color: colors.primary }}>{welcome ? 'WELCOME BONUS' : 'REWARDS'}</Text>
      <Text style={{ fontSize: 28, fontWeight: '900', color: text, textAlign: 'center' }}>{welcome ? '100 Mint Coins' : 'Earn Mint Coins'}</Text>
      <Text style={{ fontSize: 16, color: text, lineHeight: 23, textAlign: 'center', marginBottom: 8 }}>
        Sign in to complete tasks, earn Mint Coins and unlock episodes.
      </Text>
      <RewardButton title="Sign in to earn rewards" onPress={() => navigation.navigate('Profile')} />
      {welcome && <Text style={{ color: text, opacity: 0.75, fontSize: 13 }}>For eligible first-time members only</Text>}
    </View>}
    {wallet && <>
      <Pressable accessibilityRole="button" accessibilityHint="Scroll to Earn Mint Coins"
        onPress={() => scroll.current?.scrollTo({ y: tasksTop ?? 0, animated: true })}
        style={{ backgroundColor: colors.primary, borderRadius: 20, padding: 20, gap: 6 }}>
        <Text style={{ color: colors.background, fontWeight: '600' }}>Available balance</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <MintCoin size={46} />
          <Text adjustsFontSizeToFit numberOfLines={1} style={{ flex: 1, color: colors.background,
            fontSize: 26, fontWeight: '800' }}>{mintAmount(wallet.coins)}</Text>
        </View>
        <Text style={{ color: colors.background }}>
          First {wallet.freeEpisodes} episodes free per series, then {mintAmount(wallet.price)} or ads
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
              <Text style={{ color: text, fontSize: 12 }}>Day {index + 1}</Text>
              <MintCoin size={22} />
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: text, fontWeight: '700' }}>
                {done ? 'Done' : '+' + coins}
              </Text>
            </View>;
          })}
        </View>
        <RewardButton title={wallet.checkin.claimed ? 'Checked in today' : (wallet.vipUntil ? 'Check in for ' : 'Watch 1 ad to check in for ') +
          mintAmount(wallet.checkin.coins[wallet.checkin.day - 1])} disabled={busy || wallet.checkin.claimed}
          onPress={() => run('checkin')} />
      </View>}
      <StoreOffers wallet={wallet} text={text} busy={busy} setBusy={setBusy} confirmed={setWallet} />
      <Text onLayout={event => setTasksTop(event.nativeEvent.layout.y)}
        style={{ color: text, fontSize: 20, fontWeight: '700' }}>Earn Mint Coins</Text>
      {wallet.feedbackCoins > 0 && <ProfileSupport reward={wallet.feedbackCoins} onSubmitted={() => run()} />}
      {wallet.waits?.map(wait => <Text key={wait.queue} style={{ color: text }}>
        {wait.queue === 'video' ? 'Watch videos' : 'Follow or subscribe'} ({wait.count}/{wait.limit}) - {
          wait.count >= wait.limit ? 'Daily limit reached' : 'Next link'} at {new Date(wait.available).toLocaleTimeString()}
      </Text>)}
      {wallet.tasks.map(task => <TaskCard key={task._id} task={task} busy={busy} submit={() => run(task)} />)}
      {!wallet.feedbackCoins && !wallet.tasks.length && !wallet.waits?.length && <Text style={{ color: text }}>No new tasks right now.</Text>}
    </>}
    {!!message && <Text accessibilityRole="alert" style={{ color: text }}>{message}</Text>}
    {!guest && <RewardButton title={busy ? 'Please wait...' : 'Refresh rewards'} secondary
      disabled={busy} onPress={() => run()} />}
    </ScrollView>
    {busy && <MintCoinLoader overlay />}
  </SafeAreaView>;
}

// Share touch feedback and sizing across sign-in, tasks and refresh.
function RewardButton({ title, onPress, disabled, secondary }: {
  title: string; onPress: () => void; disabled?: boolean; secondary?: boolean;
}) {
  const { text } = usePalette();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled}
    onPress={onPress} style={({ pressed }) => ({
      flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, minHeight: 54,
      borderRadius: 18, paddingHorizontal: 14, alignSelf: 'stretch', opacity: disabled ? 0.5 : pressed ? 0.78 : 1,
      backgroundColor: secondary ? colors.primary + '14' : colors.primary,
    })}>
    <Text style={{ color: secondary ? text : colors.background, fontSize: 16, fontWeight: '800',
      flexShrink: 1, textAlign: 'center' }}>{title}</Text>
    {!secondary && <Text style={{ color: colors.background, fontSize: 23 }}>{'\u2192'}</Text>}
  </Pressable>;
}

// Use one action per eligible task.
function TaskCard({ task, busy, submit }: {
  task: Task; busy: boolean; submit: () => Promise<void>;
}) {
  const { text } = usePalette();
  return <View style={{ gap: 12, borderRadius: 16, backgroundColor: colors.primary + '18', padding: 16 }}>
    <Text style={{ color: text, fontWeight: '700', fontSize: 17 }}>{task.title}{task.limit ? ' (' + task.count + '/' + task.limit + ')' : ''}</Text>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <MintCoin /><Text style={{ color: text, fontWeight: '700' }}>+{mintAmount(task.coins)}</Text>
    </View>
    <RewardButton disabled={busy} title={task.kind === 'ad' ? 'Watch ad' :
      task.builtin === 'invite' ? 'Invite friends' : task.builtin === 'share' ? 'Share with friends' :
      task.queue === 'video' ? 'Open video' : task.queue === 'follow' ? 'Open channel or profile' : 'Open task'}
      onPress={submit} />
  </View>;
}
